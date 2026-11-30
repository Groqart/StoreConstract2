import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import {
  optionalAuth,
  requireAuth,
  type AuthenticatedRequest,
} from './src/middleware/auth.ts';
import {
  getOrCreateUser,
  getPluginById,
  getPublishedProjectBySlug,
  incrementPluginDownloads,
  listPublicPlugins,
  listUserProjects,
  saveProjectRecord,
  upsertPlugin,
} from './src/db/repositories.ts';
import { validatePluginCodeSecurity } from './src/engine/pluginEngine.ts';
import {
  compilePluginsWithEsbuild,
  generateIsolatedPublishedHtml,
} from './src/server/pluginBundler.ts';
import { routeUnifiedAiCompletion } from './src/server/aiRouter.ts';
import { WorkspaceBridge, type ServerLogEntry } from './src/server/workspaceBridge.ts';
import { createStoreMcpServer } from './src/server/mcpServer.ts';
import type { AiProviderId, ProductSku, StoreDocument, StorePlugin } from './src/engine/types.ts';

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

const publishedMemoryCache = new Map<string, { html: string; bundleJs: string; updatedAt: string }>();

const workspaceBridge = new WorkspaceBridge({
  onPublishPersist: async ({ slug, doc, catalog, pluginsToBundle, bundleJs, html }) => {
    publishedMemoryCache.set(slug, {
      html,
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

  // Serve compiled isolated storefront at /store/:slug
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

  app.get('/api/ai/status', (_req, res) => {
    return res.json({
      serverKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Milestone 1: Unified BYOK AI Router (Gemini, OpenAI, Anthropic, OpenRouter)
  app.post('/api/ai/complete', async (req, res) => {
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
      const result = await routeUnifiedAiCompletion({
        provider,
        model: model || 'gemini-4-hydrogen',
        apiKey,
        baseUrl,
        allowServerFallback,
        request,
      });
      return res.json(result);
    } catch (err) {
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

  app.post('/api/ai/merchandising-audit', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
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
