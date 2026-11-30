import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { promises as dnsPromises } from 'dns';
import { GoogleGenAI, Type } from '@google/genai';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import {
  optionalAuth,
  requireAuth,
  type AuthenticatedRequest,
} from './src/middleware/auth.ts';
import {
  acceptProjectTransfer,
  createOrderRecord,
  createProjectTransfer,
  getOrCreateUser,
  getPluginById,
  getPublishedProjectBySlug,
  incrementPluginDownloads,
  listOrders,
  listPublicPlugins,
  listUserProjects,
  saveProjectRecord,
  updateOrderStatus,
  upsertPlugin,
} from './src/db/repositories.ts';
import { validatePluginCodeSecurity } from './src/engine/pluginEngine.ts';
import {
  compilePluginsWithEsbuild,
  generateIsolatedPublishedHtml,
} from './src/server/pluginBundler.ts';
import {
  consumeFreemiumQuota,
  FREEMIUM_DAILY_QUOTA_LIMIT,
  FreemiumQuotaExceededError,
  getFreemiumQuotaStatus,
  routeUnifiedAiCompletion,
} from './src/server/aiRouter.ts';
import { WorkspaceBridge, type ServerLogEntry } from './src/server/workspaceBridge.ts';
import { createStoreMcpServer } from './src/server/mcpServer.ts';
import type {
  AiProviderId,
  OrderStatus,
  ProductSku,
  StoreDocument,
  StorePlugin,
} from './src/engine/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface AuditCardInput {
  cardId: string;
  sku: string;
  title: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  preset: string;
  views: number;
  addToCartRate: number;
  revenue: number;
}

interface AuditCatalogInput {
  id: string;
  sku: string;
  title: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  views: number;
  addToCartRate: number;
  revenue: number;
}

const publishedMemoryCache = new Map<
  string,
  { html: string; pagesHtml?: Record<string, string>; bundleJs: string; updatedAt: string }
>();

const workspaceBridge = new WorkspaceBridge({
  onPublishPersist: async ({ slug, doc, catalog, pluginsToBundle, bundleJs, html }) => {
    publishedMemoryCache.set(slug, {
      html,
      pagesHtml: {},
      bundleJs,
      updatedAt: new Date().toISOString(),
    });
    try {
      await saveProjectRecord({
        id: `pub-${slug}`,
        ownerUid: 'anonymous-preview',
        name: doc.storeName || doc.header.brandName || slug,
        slug,
        doc,
        catalog,
        installedPluginIds: pluginsToBundle.map((p) => p.id),
        publishedBundleJs: bundleJs,
        publishedHtml: html,
      });
    } catch {
      // non-fatal DB fallback
    }
  },
});

const mcpSessions = new Map<
  string,
  { transport: StreamableHTTPServerTransport; projectId: string }
>();
const mcpSseSessions = new Map<
  string,
  { transport: SSEServerTransport; projectId: string }
>();

function extractBearerOrQueryToken(req: express.Request): string | undefined {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const headerToken = req.headers['x-mcp-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return undefined;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // Sync authenticated user profile into PostgreSQL
  app.post('/api/auth/sync', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.user!;
      const dbUser = await getOrCreateUser(
        user.uid,
        user.email || `${user.uid}@users.local`,
        user.name,
      );
      return res.json({ user: dbUser });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to sync user profile.',
      });
    }
  });

  // Marketplace: List public plugins (search, category, sort)
  app.get('/api/plugins', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const sort = req.query.sort === 'recent' ? 'recent' : 'popular';
      const items = await listPublicPlugins({ q, category, sort });
      return res.json({ plugins: items });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load plugins.',
      });
    }
  });

  // Marketplace: Publish new or forked plugin (requires Firebase Auth + security scan)
  app.post('/api/plugins', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.user!;
      await getOrCreateUser(
        user.uid,
        user.email || `${user.uid}@users.local`,
        user.name,
      );

      const payload = req.body as Partial<StorePlugin>;
      if (!payload || !payload.name?.trim() || !payload.sourceCode?.trim()) {
        return res.status(400).json({
          error: 'Plugin name and JSX sourceCode are required.',
        });
      }
      if (!Array.isArray(payload.propsSchema)) {
        return res.status(400).json({
          error: 'Plugin propsSchema must be an array.',
        });
      }

      const sec = validatePluginCodeSecurity(payload.sourceCode);
      if (!sec.valid) {
        return res.status(422).json({
          error: 'Plugin failed security validation.',
          violations: sec.violations,
        });
      }

      const pluginId =
        payload.id && /^[a-zA-Z0-9_-]{3,80}$/.test(payload.id)
          ? payload.id
          : `mkt-${Date.now().toString(36)}`;

      const saved = await upsertPlugin(
        {
          id: pluginId,
          name: payload.name.trim(),
          version: payload.version || '1.0.0',
          author: user.name || payload.author || 'Creator',
          authorUid: user.uid,
          description: payload.description?.trim() || 'Community storefront plugin',
          category: payload.category || 'Custom',
          targetKind: payload.targetKind || 'section',
          basePluginId: payload.basePluginId ?? null,
          propsSchema: payload.propsSchema,
          sourceCode: payload.sourceCode,
          defaultStyles: payload.defaultStyles ?? {},
          isSystem: false,
          isPublic: true,
        },
        user.uid,
        user.name || 'Creator',
      );

      return res.status(201).json({ plugin: saved });
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_PLUGIN_OWNER') {
        return res.status(403).json({ error: 'Only the original author can update this plugin ID.' });
      }
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to publish plugin.',
      });
    }
  });

  // Marketplace: Install plugin & increment downloads_count
  app.post('/api/plugins/:id/install', async (req, res) => {
    try {
      const id = req.params.id;
      const updated = await incrementPluginDownloads(id);
      if (!updated) {
        const existing = await getPluginById(id);
        if (!existing) {
          return res.status(404).json({ error: 'Plugin not found.' });
        }
        return res.json({ plugin: existing });
      }
      return res.json({ plugin: updated });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to install plugin.',
      });
    }
  });

  // Cloud Projects: List & Save user workspaces
  app.get('/api/projects', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const rows = await listUserProjects(req.user!.uid);
      return res.json({ projects: rows });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to list projects.',
      });
    }
  });

  app.post('/api/projects', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.user!;
      await getOrCreateUser(
        user.uid,
        user.email || `${user.uid}@users.local`,
        user.name,
      );
      const { id, name, slug, doc, catalog, installedPluginIds } = req.body as {
        id?: string;
        name?: string;
        slug?: string;
        doc?: StoreDocument;
        catalog?: ProductSku[];
        installedPluginIds?: string[];
      };
      if (!doc || !catalog) {
        return res.status(400).json({ error: 'Store doc and catalog are required.' });
      }
      const cleanSlug = (slug || doc.header.brandName || 'kinetic-studio')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '') || 'kinetic-studio';
      const saved = await saveProjectRecord({
        id: id || `proj-${user.uid.slice(0, 8)}`,
        ownerUid: user.uid,
        name: name || doc.storeName || 'Kinetic Studio',
        slug: cleanSlug,
        doc,
        catalog,
        installedPluginIds: installedPluginIds ?? [],
      });
      return res.json({ project: saved });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save project.',
      });
    }
  });

  // Milestone 5: Production Build (esbuild) & Isolated Storefront Publish
  app.post('/api/publish', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { slug: rawSlug, doc, catalog, activePlugins, plugins } = req.body as {
        slug?: string;
        doc?: StoreDocument;
        catalog?: ProductSku[];
        activePlugins?: StorePlugin[];
        plugins?: StorePlugin[];
      };
      if (!doc || !Array.isArray(catalog)) {
        return res.status(400).json({ error: 'StoreDocument and catalog are required to publish.' });
      }

      const cleanSlug = (rawSlug || doc.header.brandName || 'kinetic-studio')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '') || 'kinetic-studio';

      const rawPlugins = Array.isArray(activePlugins)
        ? activePlugins
        : Array.isArray(plugins)
          ? plugins
          : [];
      const referencedPluginIds = new Set<string>();
      for (const secId of doc.pageOrder ?? []) {
        const node = doc.nodes?.[secId];
        if (node?.visible && node.kind === 'custom-plugin' && node.pluginId) {
          referencedPluginIds.add(node.pluginId);
        }
      }
      for (const card of Object.values(doc.cards ?? {})) {
        if (card.pluginId && card.pluginId !== 'sys-product-card') {
          referencedPluginIds.add(card.pluginId);
        }
      }
      const pluginsToBundle = rawPlugins.filter(
        (p) => !p.isSystem || referencedPluginIds.has(p.id),
      );
      const bundleResult = await compilePluginsWithEsbuild(pluginsToBundle);
      const html = generateIsolatedPublishedHtml({
        slug: cleanSlug,
        doc,
        catalog,
        activePlugins: pluginsToBundle,
        bundleResult,
      });

      const pagesHtml: Record<string, string> = {};
      for (const page of Object.values(doc.pages ?? {})) {
        if (page.id !== 'home' && page.slug) {
          pagesHtml[page.slug] = generateIsolatedPublishedHtml({
            slug: cleanSlug,
            doc,
            catalog,
            activePlugins: pluginsToBundle,
            bundleResult,
            pageId: page.id,
          });
        }
      }

      const isolatedCardSlots = Object.values(doc.cards).filter(
        (c) => c.pluginId && c.pluginId !== 'sys-product-card' && bundleResult.artifacts[c.pluginId],
      ).length;
      const isolatedSectionSlots = doc.pageOrder.filter((id) => {
        const node = doc.nodes[id];
        return (
          node?.visible &&
          node.kind === 'custom-plugin' &&
          node.pluginId &&
          bundleResult.artifacts[node.pluginId]
        );
      }).length;
      const isolatedPluginCount = isolatedCardSlots + isolatedSectionSlots;

      publishedMemoryCache.set(cleanSlug, {
        html,
        pagesHtml,
        bundleJs: bundleResult.bundleJs,
        updatedAt: new Date().toISOString(),
      });

      try {
        const ownerUid = req.user?.uid ?? 'anonymous-preview';
        if (req.user) {
          await getOrCreateUser(
            req.user.uid,
            req.user.email || `${req.user.uid}@users.local`,
            req.user.name,
          );
        }
        await saveProjectRecord({
          id: `pub-${cleanSlug}`,
          ownerUid,
          name: doc.storeName || doc.header.brandName || cleanSlug,
          slug: cleanSlug,
          doc,
          catalog,
          installedPluginIds: pluginsToBundle.map((p) => p.id),
          publishedBundleJs: bundleResult.bundleJs,
          publishedHtml: html,
        });
      } catch (dbErr) {
        console.warn('Non-fatal DB persistence fallback for /api/publish:', dbErr);
      }

      return res.json({
        slug: cleanSlug,
        url: `/store/${cleanSlug}`,
        liveUrl: `/store/${cleanSlug}`,
        pageUrls: Object.keys(pagesHtml).map((ps) => `/store/${cleanSlug}/${ps}`),
        bundleSizeBytes: bundleResult.bundleSizeBytes,
        bundleSizeKb: Number((bundleResult.bundleSizeBytes / 1024).toFixed(1)),
        compileTimeMs: bundleResult.compileTimeMs,
        pluginCount: bundleResult.pluginCount,
        isolatedPluginCount,
      });
    } catch (err) {
      return res.status(422).json({
        error: err instanceof Error ? err.message : 'Failed to compile production storefront bundle.',
      });
    }
  });

  // Serve compiled isolated storefront at /store/:slug and /store/:slug/:pageSlug
  app.get('/store/:slug', async (req, res) => {
    const slug = req.params.slug;
    try {
      const record = await getPublishedProjectBySlug(slug);
      if (record?.publishedHtml) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(record.publishedHtml);
      }
    } catch {
      // fall back to memory cache if needed
    }

    const mem = publishedMemoryCache.get(slug) || workspaceBridge.getPublishedHtml(slug);
    if (mem) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(mem.html);
    }

    return res.status(404).send(`<!doctype html><html><body style="font-family:system-ui;padding:48px;text-align:center;"><h1>Store "${slug}" not published yet</h1><p>Click <strong>Publish</strong> inside Store Engine 2.0 to compile and deploy this storefront.</p></body></html>`);
  });

  app.get('/store/:slug/:pageSlug', async (req, res) => {
    const { slug, pageSlug } = req.params;
    const mem = publishedMemoryCache.get(slug);
    if (mem?.pagesHtml?.[pageSlug]) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(mem.pagesHtml[pageSlug]);
    }
    try {
      const record = await getPublishedProjectBySlug(slug);
      const doc = record?.doc as StoreDocument | undefined;
      const catalog = (record?.catalog as ProductSku[] | undefined) ?? [];
      const targetPage = Object.values(doc?.pages ?? {}).find((p) => p.slug === pageSlug);
      if (doc && targetPage) {
        const bundleResult = await compilePluginsWithEsbuild([]);
        const pageHtml = generateIsolatedPublishedHtml({
          slug,
          doc,
          catalog,
          activePlugins: [],
          bundleResult,
          pageId: targetPage.id,
        });
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(pageHtml);
      }
    } catch {
      // fall through to 404
    }
    return res.status(404).send(`<!doctype html><html><body style="font-family:system-ui;padding:48px;text-align:center;"><h1>Page "/${pageSlug}" not found</h1><p><a href="/store/${slug}">Return to storefront home</a></p></body></html>`);
  });

  // Media Stock Search Proxy (Unsplash / Pexels + curated studio library fallback)
  app.get('/api/media/stock-search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const queryLower = q.toLowerCase();

    const unsplashKey = process.env.UNSPLASH_ACCESS_KEY?.trim();
    const pexelsKey = process.env.PEXELS_API_KEY?.trim();

    if (unsplashKey && q) {
      try {
        const resp = await fetch(
          `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=12`,
          { headers: { Authorization: `Client-ID ${unsplashKey}` } },
        );
        if (resp.ok) {
          const data = (await resp.json()) as { results?: any[] };
          const items = (data.results ?? []).map((img: any) => ({
            id: `uns-${img.id}`,
            title: img.alt_description || img.description || q,
            url: img.urls?.regular || img.urls?.small,
            thumbUrl: img.urls?.small || img.urls?.thumb,
            author: img.user?.name || 'Unsplash',
            source: 'unsplash',
            tags: [q],
          }));
          return res.json({ items, provider: 'unsplash' });
        }
      } catch {
        // fall back to local curated catalog
      }
    }

    if (pexelsKey && q) {
      try {
        const resp = await fetch(
          `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=12`,
          { headers: { Authorization: pexelsKey } },
        );
        if (resp.ok) {
          const data = (await resp.json()) as { photos?: any[] };
          const items = (data.photos ?? []).map((p: any) => ({
            id: `pxl-${p.id}`,
            title: p.alt || q,
            url: p.src?.large || p.src?.medium,
            thumbUrl: p.src?.medium || p.src?.small,
            author: p.photographer || 'Pexels',
            source: 'pexels',
            tags: [q],
          }));
          return res.json({ items, provider: 'pexels' });
        }
      } catch {
        // fall back to local curated catalog
      }
    }

    const curatedStock = [
      { id: 'stk-sneaker', title: 'Minimal Sneaker Studio Shot', url: '/assets/stock/sneaker-studio.jpg', thumbUrl: '/assets/stock/sneaker-studio.jpg', author: 'Studio Archive', source: 'local-stock', tags: ['shoes', 'sneaker', 'fashion', 'footwear', 'sport', 'кроссовки', 'обувь'] },
      { id: 'stk-lookbook', title: 'Editorial Fashion Lookbook', url: '/assets/stock/lookbook-editorial.jpg', thumbUrl: '/assets/stock/lookbook-editorial.jpg', author: 'Studio Archive', source: 'local-stock', tags: ['fashion', 'apparel', 'editorial', 'hoodie', 'мода', 'одежда', 'лукбук'] },
      { id: 'stk-lamp', title: 'Sculptural Architectural Lamp', url: '/assets/stock/interior-lamp.jpg', thumbUrl: '/assets/stock/interior-lamp.jpg', author: 'Studio Archive', source: 'local-stock', tags: ['home', 'interior', 'lamp', 'decor', 'architecture', 'интерьер', 'лампа'] },
      { id: 'stk-tech', title: 'Matte Audio Headphones', url: '/assets/stock/tech-headphones.jpg', thumbUrl: '/assets/stock/tech-headphones.jpg', author: 'Studio Archive', source: 'local-stock', tags: ['tech', 'audio', 'headphones', 'gadget', 'техника', 'наушники'] },
      { id: 'stk-serum', title: 'Minimalist Skincare Serum', url: '/assets/stock/cosmetics-serum.jpg', thumbUrl: '/assets/stock/cosmetics-serum.jpg', author: 'Studio Archive', source: 'local-stock', tags: ['beauty', 'cosmetics', 'serum', 'skincare', 'косметика', 'уход'] },
      { id: 'stk-drop', title: 'Monochrome Capsule Backdrop', url: '/assets/aistudio/image_abf9172b_1d47fc28.jpg', thumbUrl: '/assets/aistudio/image_abf9172b_1d47fc28.jpg', author: 'Studio Archive', source: 'local-stock', tags: ['minimal', 'dark', 'studio', 'hero', 'баннер', 'минимализм'] },
    ];

    const filtered = queryLower
      ? curatedStock.filter(
          (item) =>
            item.title.toLowerCase().includes(queryLower) ||
            item.tags.some((t) => t.toLowerCase().includes(queryLower)),
        )
      : curatedStock;

    return res.json({
      items: filtered.length > 0 ? filtered : curatedStock,
      provider: 'studio-stock',
    });
  });

  // Mini-CRM Orders & Leads API
  app.get('/api/orders', async (req, res) => {
    try {
      const projectSlug = typeof req.query.projectSlug === 'string' ? req.query.projectSlug : undefined;
      const items = await listOrders(projectSlug);
      return res.json({ orders: items });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to list orders.',
      });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const body = req.body ?? {};
      const customerName = String(body.customerName || '').trim();
      if (!customerName) {
        return res.status(400).json({ error: 'customerName is required.' });
      }
      const order = await createOrderRecord({
        projectSlug: String(body.projectSlug || 'kinetic-studio'),
        customerName,
        phone: String(body.phone || ''),
        email: String(body.email || ''),
        address: String(body.address || ''),
        itemsJson: Array.isArray(body.itemsJson) ? body.itemsJson : [],
        totalAmount: Number(body.totalAmount || 0),
        promoCode: body.promoCode ? String(body.promoCode) : null,
        status:
          body.status === 'paid' || body.status === 'shipped' ? body.status : 'new',
        paymentGateway: body.paymentGateway ? String(body.paymentGateway) : undefined,
        deliveryMethod: body.deliveryMethod ? String(body.deliveryMethod) : undefined,
        pickupPoint: body.pickupPoint ? String(body.pickupPoint) : undefined,
        sourceType: body.sourceType === 'lead' ? 'lead' : 'order',
      });
      return res.status(201).json({ order });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create order.',
      });
    }
  });

  app.patch('/api/orders/:id', async (req, res) => {
    try {
      const status = req.body?.status as OrderStatus | undefined;
      if (status !== 'new' && status !== 'paid' && status !== 'shipped') {
        return res.status(400).json({ error: 'status must be new, paid, or shipped.' });
      }
      const updated = await updateOrderStatus(req.params.id, status);
      if (!updated) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      return res.json({ order: updated });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update order.',
      });
    }
  });

  // Project Ownership Transfer API
  app.post('/api/projects/:id/transfer', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const toEmail = String(req.body?.targetEmail || req.body?.toEmail || '').trim();
      if (!toEmail || !toEmail.includes('@')) {
        return res.status(400).json({ error: 'Valid recipient email is required.' });
      }
      const fromUid = req.user?.uid || 'anonymous-preview';
      const transfer = await createProjectTransfer({
        projectId: req.params.id,
        fromUid,
        toEmail,
        snapshot: req.body?.doc
          ? {
              doc: req.body.doc,
              catalog: Array.isArray(req.body.catalog) ? req.body.catalog : undefined,
              userPlugins: Array.isArray(req.body.userPlugins) ? req.body.userPlugins : undefined,
              storeName: typeof req.body.doc?.storeName === 'string' ? req.body.doc.storeName : undefined,
            }
          : undefined,
      });
      return res.status(201).json({
        transfer,
        acceptUrl: `/?transferToken=${encodeURIComponent(transfer.token)}`,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to initiate project transfer.',
      });
    }
  });

  app.post('/api/projects/transfer/accept', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const token = String(req.body?.token || '').trim();
      if (!token) {
        return res.status(400).json({ error: 'Transfer token is required.' });
      }
      const newOwnerUid = req.user?.uid || `transferred-${Date.now().toString(36)}`;
      const newOwnerEmail = req.user?.email || String(req.body?.email || 'recipient@studio.local');
      const result = await acceptProjectTransfer({
        token,
        newOwnerUid,
        newOwnerEmail,
      });
      if (!result.ok) {
        return res.status(404).json({ error: result.error });
      }
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to accept transfer.',
      });
    }
  });

  // Custom Domain DNS Verification API
  app.post('/api/domains/verify', async (req, res) => {
    const rawDomain = String(req.body?.domain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');

    if (!rawDomain || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(rawDomain)) {
      return res.status(400).json({
        verified: false,
        error: 'Enter a valid domain name (e.g. shop.brand.com).',
      });
    }

    try {
      const [cnames, ips] = await Promise.allSettled([
        dnsPromises.resolveCname(rawDomain),
        dnsPromises.resolve4(rawDomain),
      ]);

      const cnameList = cnames.status === 'fulfilled' ? cnames.value : [];
      const ipList = ips.status === 'fulfilled' ? ips.value : [];
      const pointsToPlatform = cnameList.some(
        (c) => c.includes('store-engine') || c.includes('run.app') || c.includes('localhost'),
      );

      if (pointsToPlatform || ipList.length > 0) {
        return res.json({
          domain: rawDomain,
          verified: pointsToPlatform || ipList.length > 0,
          cnameRecords: cnameList,
          aRecords: ipList,
          checkedAt: new Date().toISOString(),
          message: pointsToPlatform
            ? 'CNAME verified and pointing to Store Engine Edge.'
            : `DNS A-record found (${ipList[0]}). SSL provisioning ready.`,
        });
      }

      return res.json({
        domain: rawDomain,
        verified: false,
        cnameRecords: [],
        aRecords: [],
        checkedAt: new Date().toISOString(),
        message: 'No A or CNAME record detected yet. Add CNAME → edge.storeengine.app and retry.',
      });
    } catch (err) {
      return res.json({
        domain: rawDomain,
        verified: false,
        cnameRecords: [],
        aRecords: [],
        checkedAt: new Date().toISOString(),
        message: err instanceof Error ? err.message : 'DNS lookup did not find a matching record.',
      });
    }
  });

  app.get('/api/ai/status', optionalAuth, (req: AuthenticatedRequest, res) => {
    const quotaKey = req.user?.uid || req.ip || 'anon-local';
    return res.json({
      serverKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      freemiumQuota: getFreemiumQuotaStatus(quotaKey),
      dailyQuotaLimit: FREEMIUM_DAILY_QUOTA_LIMIT,
    });
  });

  // Milestone 1: Unified BYOK AI Router (Gemini, OpenAI, Anthropic, OpenRouter) + Freemium Quota
  app.post('/api/ai/complete', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { provider, model, apiKey, baseUrl, allowServerFallback, request } = req.body as {
        provider?: AiProviderId;
        model?: string;
        apiKey?: string;
        baseUrl?: string;
        allowServerFallback?: boolean;
        request?: any;
      };
      if (!provider || !request || !Array.isArray(request.messages)) {
        return res.status(400).json({ error: 'provider and request.messages are required.' });
      }
      const quotaKey = req.user?.uid || req.ip || 'anon-local';
      const result = await routeUnifiedAiCompletion({
        provider,
        model: model || 'gemini-4-hydrogen',
        apiKey,
        baseUrl,
        allowServerFallback,
        quotaKey,
        request,
      });
      return res.json({
        ...result,
        freemiumQuota: getFreemiumQuotaStatus(quotaKey),
      });
    } catch (err) {
      if (err instanceof FreemiumQuotaExceededError) {
        return res.status(429).json({
          error: err.message,
          quotaExceeded: true,
        });
      }
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'AI provider completion failed.',
      });
    }
  });

  // Milestone 3 & 4: Workspace Sync + MCP Config + SSE Stream
  app.get('/api/mcp/config', (req, res) => {
    const projectId = typeof req.query.projectId === 'string' && req.query.projectId.trim()
      ? req.query.projectId.trim()
      : 'default-studio';
    const ws = workspaceBridge.getOrCreateWorkspace(projectId);
    return res.json({
      projectId: ws.projectId,
      mcpToken: ws.mcpToken,
      endpointPath: `/api/mcp?projectId=${encodeURIComponent(ws.projectId)}`,
      sseEndpointPath: `/api/mcp/sse?projectId=${encodeURIComponent(ws.projectId)}`,
    });
  });

  app.post('/api/mcp/regenerate-token', (req, res) => {
    const projectId =
      typeof req.body?.projectId === 'string' && req.body.projectId.trim()
        ? req.body.projectId.trim()
        : 'default-studio';
    const nextToken = workspaceBridge.regenerateMcpToken(projectId);
    return res.json({ projectId, mcpToken: nextToken });
  });

  app.post('/api/workspace/sync', (req, res) => {
    try {
      const { projectId, doc, catalog, userPlugins, runtimeLogs } = req.body as {
        projectId?: string;
        doc?: StoreDocument;
        catalog?: ProductSku[];
        userPlugins?: StorePlugin[];
        runtimeLogs?: ServerLogEntry[];
      };
      if (!doc || !Array.isArray(catalog)) {
        return res.status(400).json({ error: 'doc and catalog are required.' });
      }
      const ws = workspaceBridge.syncFromBrowser({
        projectId: projectId?.trim() || 'default-studio',
        doc,
        catalog,
        userPlugins,
        runtimeLogs,
      });
      return res.json({
        ok: true,
        projectId: ws.projectId,
        mcpToken: ws.mcpToken,
        updatedAt: ws.updatedAt,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Workspace sync failed.',
      });
    }
  });

  app.get('/api/workspace/stream', (req, res) => {
    const projectId =
      typeof req.query.projectId === 'string' && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : 'default-studio';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: unknown) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    sendEvent({
      type: 'connected',
      projectId,
      timestamp: new Date().toISOString(),
    });

    const unsubscribe = workspaceBridge.subscribe(projectId, (event) => {
      sendEvent(event);
    });

    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  // Milestone 3: Official MCP Server Endpoint (Streamable HTTP: POST / GET / DELETE /api/mcp)
  app.all('/api/mcp', async (req, res) => {
    const projectId =
      typeof req.query.projectId === 'string' && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : 'default-studio';
    const token = extractBearerOrQueryToken(req);

    if (!workspaceBridge.verifyMcpToken(projectId, token)) {
      return res.status(401).json({
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: 'Unauthorized: valid project MCP token required in Authorization: Bearer <token>.',
        },
        id: null,
      });
    }

    const sessionIdHeader = req.headers['mcp-session-id'];
    const sessionId = typeof sessionIdHeader === 'string' ? sessionIdHeader : undefined;

    try {
      if (sessionId && mcpSessions.has(sessionId)) {
        const entry = mcpSessions.get(sessionId)!;
        await entry.transport.handleRequest(req, res, req.body);
        return;
      }

      const isInitRequest =
        req.method === 'POST' &&
        (req.body?.method === 'initialize' ||
          (Array.isArray(req.body) && req.body.some((m: any) => m?.method === 'initialize')));

      if (isInitRequest && req.headers['x-mcp-stateless'] !== '1') {
        // Stateful session transport for Cursor / Claude Desktop / MCP Inspector
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => randomUUID(),
          onsessioninitialized: (sid) => {
            mcpSessions.set(sid, { transport, projectId });
          },
        });
        transport.onclose = () => {
          if (transport.sessionId) {
            mcpSessions.delete(transport.sessionId);
          }
        };
        const mcpServer = createStoreMcpServer(workspaceBridge, projectId);
        await mcpServer.connect(transport);
        await transport.handleRequest(req, res, req.body);
        return;
      }

      // Stateless Streamable HTTP handling (supports direct POST JSON-RPC calls)
      if (req.method === 'POST') {
        const statelessTransport = new StreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
        });
        const mcpServer = createStoreMcpServer(workspaceBridge, projectId);
        await mcpServer.connect(statelessTransport);
        await statelessTransport.handleRequest(req, res, req.body);
        return;
      }

      return res.status(400).json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Bad Request: Missing valid MCP session ID or POST payload.' },
        id: null,
      });
    } catch (err) {
      if (!res.headersSent) {
        return res.status(500).json({
          jsonrpc: '2.0',
          error: {
            code: -32603,
            message: err instanceof Error ? err.message : 'Internal MCP server error',
          },
          id: null,
        });
      }
    }
  });

  // Legacy MCP SSE transport compatibility (/api/mcp/sse + /api/mcp/messages)
  app.get('/api/mcp/sse', async (req, res) => {
    const projectId =
      typeof req.query.projectId === 'string' && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : 'default-studio';
    const token = extractBearerOrQueryToken(req);
    if (!workspaceBridge.verifyMcpToken(projectId, token)) {
      return res.status(401).json({ error: 'Unauthorized: valid project MCP token required.' });
    }

    const transport = new SSEServerTransport(
      `/api/mcp/messages?projectId=${encodeURIComponent(projectId)}&token=${encodeURIComponent(token!)}`,
      res,
    );
    mcpSseSessions.set(transport.sessionId, { transport, projectId });
    res.on('close', () => {
      mcpSseSessions.delete(transport.sessionId);
    });
    const mcpServer = createStoreMcpServer(workspaceBridge, projectId);
    await mcpServer.connect(transport);
  });

  app.post('/api/mcp/messages', async (req, res) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
    const entry = mcpSseSessions.get(sessionId);
    if (!entry) {
      return res.status(404).json({ error: 'MCP SSE session not found.' });
    }
    const token = extractBearerOrQueryToken(req);
    if (!workspaceBridge.verifyMcpToken(entry.projectId, token)) {
      return res.status(401).json({ error: 'Unauthorized MCP token.' });
    }
    await entry.transport.handlePostMessage(req, res, req.body);
  });

  app.post('/api/ai/merchandising-audit', optionalAuth, async (req: AuthenticatedRequest, res) => {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
    }
    const quotaKey = req.user?.uid || req.ip || 'anon-local';
    const quota = consumeFreemiumQuota(quotaKey);
    if (!quota.allowed) {
      return res.status(429).json({
        error: `Free daily AI quota reached (${FREEMIUM_DAILY_QUOTA_LIMIT}/day). Add your own BYOK key in AI Settings for unlimited requests.`,
        quotaExceeded: true,
      });
    }

    const { storeName, hero, cards, dynamicRules, fullCatalog } = req.body as {
      storeName?: string;
      hero?: { headline: string; subtitle: string; ctaLabel: string };
      cards?: AuditCardInput[];
      dynamicRules?: {
        sourceMode?: string;
        categoryFilter?: string;
        sortBy?: string;
        hideOutOfStock?: boolean;
        limit?: number;
      };
      fullCatalog?: AuditCatalogInput[];
    };

    if (!Array.isArray(cards) || cards.length === 0) {
      return res.status(400).json({ error: 'Catalog cards payload is required.' });
    }

    try {
      const reserveSkus = Array.isArray(fullCatalog)
        ? fullCatalog.filter(
            (s) => !cards.some((c) => c.sku.toLowerCase() === s.sku.toLowerCase()),
          )
        : [];

      const prompt = [
        `You are a senior e-commerce conversion rate optimization (CRO) & visual merchandising strategist reviewing the storefront "${storeName || 'Store'}".`,
        `Current Hero Banner:`,
        `- Headline: "${hero?.headline ?? ''}"`,
        `- Subtitle: "${hero?.subtitle ?? ''}"`,
        `- CTA: "${hero?.ctaLabel ?? ''}"`,
        ``,
        `Grid Configuration: mode=${dynamicRules?.sourceMode ?? 'manual'}, category=${dynamicRules?.categoryFilter ?? 'all'}, sort=${dynamicRules?.sortBy ?? 'manual'}, hideOutOfStock=${Boolean(dynamicRules?.hideOutOfStock)}, limit=${dynamicRules?.limit ?? cards.length}`,
        ``,
        `Current Product Grid Cards (in display order):`,
        ...cards.map(
          (c, idx) =>
            `${idx + 1}. [${c.cardId}] ${c.title} (${c.sku}) | $${c.price}${
              c.compareAtPrice ? ` (was $${c.compareAtPrice})` : ''
            } | Stock: ${c.stock} | Preset: ${c.preset} | Views: ${c.views} | ATC Rate: ${c.addToCartRate}% | Revenue: $${c.revenue}`,
        ),
        ``,
        ...(reserveSkus.length > 0
          ? [
              `Reserve Catalog SKUs available to swap into weak or out-of-stock grid slots:`,
              ...reserveSkus.map(
                (s) =>
                  `- [${s.id}] ${s.title} (${s.sku}) | $${s.price} | Stock: ${s.stock} | ATC Rate: ${s.addToCartRate}% | Revenue: $${s.revenue}`,
              ),
              ``,
            ]
          : []),
        `Provide concise, actionable optimization recommendations:`,
        `1. A sharp executive summary (2 sentences max).`,
        `2. An improved high-converting Hero headline, subtitle, and CTA label.`,
        `3. Up to 3 specific card recommendations (cardId from the input, recommendedPreset in ["minimal","marketplace","quick-order","editorial"], whether to enableBadge, whether to moveToTop for high-opportunity/high-margin SKUs, optional replacementSkuId and replacementSkuTitle ONLY if swapping a weak/out-of-stock card with a stronger reserve SKU from Reserve Catalog SKUs, and a concise 1-sentence reason).`,
      ].join('\n');

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Respond strictly as valid JSON matching the requested schema. Reference only real cardIds and replacementSkuIds provided in the prompt.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              heroSuggestion: {
                type: Type.OBJECT,
                properties: {
                  headline: { type: Type.STRING },
                  subtitle: { type: Type.STRING },
                  ctaLabel: { type: Type.STRING },
                },
                required: ['headline', 'subtitle', 'ctaLabel'],
              },
              cardRecommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    cardId: { type: Type.STRING },
                    skuTitle: { type: Type.STRING },
                    recommendedPreset: { type: Type.STRING },
                    enableBadge: { type: Type.BOOLEAN },
                    moveToTop: { type: Type.BOOLEAN },
                    replacementSkuId: { type: Type.STRING },
                    replacementSkuTitle: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: [
                    'cardId',
                    'skuTitle',
                    'recommendedPreset',
                    'enableBadge',
                    'moveToTop',
                    'reason',
                  ],
                },
              },
            },
            required: ['summary', 'heroSuggestion', 'cardRecommendations'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      return res.json(parsed);
    } catch (err: unknown) {
      let message =
        err instanceof Error ? err.message : 'Failed to run AI Merchandising Audit.';
      try {
        const parsedErr = JSON.parse(message) as { error?: { message?: string } };
        if (parsedErr?.error?.message) {
          message = parsedErr.error.message;
        }
      } catch {
        // keep original error message string
      }
      return res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Store Engine 2.0 running at http://0.0.0.0:${PORT}`);
  });
}

createServer();
