import crypto from 'node:crypto';
import { createInitialStoreDocument, PRODUCT_CATALOG } from '../engine/initialData.ts';
import {
  bindPluginToCardNode,
  extractDefaultPropsFromSchema,
  insertCustomPluginSection,
  validatePluginCodeSecurity,
} from '../engine/pluginEngine.ts';
import {
  COMMUNITY_SEED_PLUGINS,
  SYSTEM_PLUGINS,
} from '../engine/systemPlugins.ts';
import { cloneDoc } from '../engine/storeEngine.ts';
import type {
  ProductSku,
  StoreAutomationRule,
  StoreDocument,
  StorePlugin,
  ThemeTokens,
} from '../engine/types.ts';
import {
  compilePluginsWithEsbuild,
  generateIsolatedPublishedHtml,
} from './pluginBundler.ts';

export interface ServerLogEntry {
  id: string;
  timestamp: string;
  level: string;
  source: string;
  message: string;
  payload?: unknown;
}

export interface WorkspaceSnapshot {
  projectId: string;
  mcpToken: string;
  doc: StoreDocument;
  catalog: ProductSku[];
  userPlugins: StorePlugin[];
  runtimeLogs: ServerLogEntry[];
  publishedUrl?: string;
  updatedAt: string;
}

export type WorkspaceStreamEvent =
  | {
      type: 'connected';
      projectId: string;
      timestamp: string;
    }
  | {
      type: 'workspace:patch';
      projectId: string;
      toolName: string;
      summary: string;
      doc: StoreDocument;
      catalog: ProductSku[];
      userPlugins: StorePlugin[];
      timestamp: string;
    }
  | {
      type: 'mcp:tool_executed';
      projectId: string;
      toolName: string;
      summary: string;
      argsPreview?: Record<string, unknown>;
      timestamp: string;
    }
  | {
      type: 'store:published';
      projectId: string;
      slug: string;
      url: string;
      bundleSizeKb: number;
      compileTimeMs: number;
      timestamp: string;
    };

type StreamListener = (event: WorkspaceStreamEvent) => void;

export interface PublishCacheEntry {
  html: string;
  bundleJs: string;
  updatedAt: string;
}

export type OnPublishPersistFn = (params: {
  slug: string;
  doc: StoreDocument;
  catalog: ProductSku[];
  pluginsToBundle: StorePlugin[];
  bundleJs: string;
  html: string;
}) => Promise<void> | void;

export class WorkspaceBridge {
  private workspaces = new Map<string, WorkspaceSnapshot>();
  private listeners = new Map<string, Set<StreamListener>>();
  private publishedCache = new Map<string, PublishCacheEntry>();
  private onPublishPersist?: OnPublishPersistFn;

  constructor(options?: { onPublishPersist?: OnPublishPersistFn }) {
    this.onPublishPersist = options?.onPublishPersist;
  }

  getOrCreateWorkspace(projectId = 'default-studio'): WorkspaceSnapshot {
    const cleanId = projectId.trim() || 'default-studio';
    const existing = this.workspaces.get(cleanId);
    if (existing) return existing;

    const fresh: WorkspaceSnapshot = {
      projectId: cleanId,
      mcpToken: crypto.randomBytes(24).toString('hex'),
      doc: createInitialStoreDocument(),
      catalog: structuredClone(PRODUCT_CATALOG),
      userPlugins: [],
      runtimeLogs: [],
      updatedAt: new Date().toISOString(),
    };
    this.workspaces.set(cleanId, fresh);
    return fresh;
  }

  regenerateMcpToken(projectId = 'default-studio'): string {
    const ws = this.getOrCreateWorkspace(projectId);
    ws.mcpToken = crypto.randomBytes(24).toString('hex');
    ws.updatedAt = new Date().toISOString();
    return ws.mcpToken;
  }

  verifyMcpToken(projectId: string, candidateToken: string | undefined | null): boolean {
    if (!candidateToken || typeof candidateToken !== 'string') return false;
    const ws = this.getOrCreateWorkspace(projectId);
    const a = Buffer.from(ws.mcpToken, 'utf8');
    const b = Buffer.from(candidateToken.trim(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  syncFromBrowser(params: {
    projectId: string;
    token?: string;
    doc: StoreDocument;
    catalog: ProductSku[];
    userPlugins?: StorePlugin[];
    runtimeLogs?: ServerLogEntry[];
  }): WorkspaceSnapshot {
    const ws = this.getOrCreateWorkspace(params.projectId);
    ws.doc = params.doc;
    ws.catalog = params.catalog;
    if (Array.isArray(params.userPlugins)) {
      ws.userPlugins = params.userPlugins;
    }
    if (Array.isArray(params.runtimeLogs)) {
      ws.runtimeLogs = params.runtimeLogs.slice(-80);
    }
    ws.updatedAt = new Date().toISOString();
    return ws;
  }

  subscribe(projectId: string, listener: StreamListener): () => void {
    const cleanId = projectId.trim() || 'default-studio';
    let set = this.listeners.get(cleanId);
    if (!set) {
      set = new Set();
      this.listeners.set(cleanId, set);
    }
    set.add(listener);
    return () => {
      set?.delete(listener);
    };
  }

  private broadcast(projectId: string, event: WorkspaceStreamEvent) {
    const set = this.listeners.get(projectId);
    if (!set) return;
    for (const listener of set) {
      try {
        listener(event);
      } catch {
        // ignore closed listener
      }
    }
  }

  private recordMcpLog(ws: WorkspaceSnapshot, toolName: string, summary: string, payload?: unknown) {
    const now = new Date();
    const ts = now.toTimeString().slice(0, 8);
    ws.runtimeLogs = [
      ...ws.runtimeLogs.slice(-79),
      {
        id: `mcp-${Date.now().toString(36)}`,
        timestamp: ts,
        level: 'info',
        source: 'MCP',
        message: `[MCP] Tool executed: ${toolName} — ${summary}`,
        payload,
      },
    ];
    this.broadcast(ws.projectId, {
      type: 'mcp:tool_executed',
      projectId: ws.projectId,
      toolName,
      summary,
      argsPreview: payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : undefined,
      timestamp: now.toISOString(),
    });
  }

  getAllPlugins(ws: WorkspaceSnapshot): StorePlugin[] {
    const map = new Map<string, StorePlugin>();
    for (const p of SYSTEM_PLUGINS) map.set(p.id, p);
    for (const p of COMMUNITY_SEED_PLUGINS) map.set(p.id, p);
    for (const p of ws.userPlugins) map.set(p.id, p);
    return Array.from(map.values());
  }

  getPublishedHtml(slug: string): PublishCacheEntry | undefined {
    return this.publishedCache.get(slug);
  }

  async createOrUpdatePlugin(
    projectId: string,
    input: {
      id?: string;
      name: string;
      description?: string;
      category?: StorePlugin['category'];
      targetKind?: 'section' | 'card';
      sourceCode: string;
      propsSchema?: StorePlugin['propsSchema'];
      mountOnCanvas?: boolean;
      targetCardId?: string;
    },
  ): Promise<{ plugin: StorePlugin; nodeId?: string; bundleSizeBytes: number }> {
    const ws = this.getOrCreateWorkspace(projectId);
    const sec = validatePluginCodeSecurity(input.sourceCode);
    if (!sec.valid) {
      throw new Error(`Security policy rejected plugin: ${sec.violations.join('; ')}`);
    }

    const pluginId =
      input.id && /^[a-zA-Z0-9_-]{3,80}$/.test(input.id)
        ? input.id
        : `mcp-plugin-${Date.now().toString(36)}`;

    const existing = ws.userPlugins.find((p) => p.id === pluginId);
    const plugin: StorePlugin = {
      id: pluginId,
      name: input.name.trim(),
      version: existing ? bumpPatch(existing.version) : '1.0.0',
      author: 'MCP Agent',
      description: input.description?.trim() || 'Created via MCP Server',
      category: input.category || 'Custom',
      targetKind: input.targetKind === 'card' ? 'card' : 'section',
      basePluginId: existing?.basePluginId ?? null,
      propsSchema: Array.isArray(input.propsSchema) ? input.propsSchema : [],
      sourceCode: input.sourceCode,
      defaultStyles: {},
      isSystem: false,
      isPublic: false,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    // Compile with esbuild to guarantee production build safety
    const compiled = await compilePluginsWithEsbuild([plugin]);

    ws.userPlugins = existing
      ? ws.userPlugins.map((p) => (p.id === plugin.id ? plugin : p))
      : [plugin, ...ws.userPlugins];

    let nodeId: string | undefined;
    const shouldMount = input.mountOnCanvas !== false;
    if (shouldMount) {
      if (plugin.targetKind === 'card') {
        const cardId =
          input.targetCardId && ws.doc.cards[input.targetCardId]
            ? input.targetCardId
            : ws.doc.nodes['page-grid']?.childrenIds[0];
        if (cardId) {
          ws.doc = bindPluginToCardNode(ws.doc, cardId, plugin);
          nodeId = cardId;
        }
      } else {
        const alreadyMounted = Object.values(ws.doc.nodes).find((n) => n.pluginId === plugin.id);
        if (alreadyMounted) {
          nodeId = alreadyMounted.id;
          const next = cloneDoc(ws.doc);
          next.nodes[nodeId] = {
            ...alreadyMounted,
            name: plugin.name,
            pluginProps: {
              ...extractDefaultPropsFromSchema(plugin.propsSchema),
              ...(alreadyMounted.pluginProps ?? {}),
            },
          };
          ws.doc = next;
        } else {
          const inserted = insertCustomPluginSection(ws.doc, plugin, 1);
          ws.doc = inserted.doc;
          nodeId = inserted.nodeId;
        }
      }
    }

    ws.updatedAt = new Date().toISOString();
    const summary = `Plugin "${plugin.name}" (${plugin.id}) compiled (${compiled.bundleSizeBytes}B) & mounted`;
    this.recordMcpLog(ws, 'create_or_update_plugin', summary, {
      pluginId: plugin.id,
      nodeId,
      targetKind: plugin.targetKind,
    });
    this.broadcast(ws.projectId, {
      type: 'workspace:patch',
      projectId: ws.projectId,
      toolName: 'create_or_update_plugin',
      summary,
      doc: ws.doc,
      catalog: ws.catalog,
      userPlugins: ws.userPlugins,
      timestamp: ws.updatedAt,
    });

    return {
      plugin,
      nodeId,
      bundleSizeBytes: compiled.bundleSizeBytes,
    };
  }

  updateCatalogSku(
    projectId: string,
    input: {
      skuIdOrCode: string;
      price?: number;
      compareAtPrice?: number;
      stock?: number;
      badge?: string;
      title?: string;
    },
  ): ProductSku {
    const ws = this.getOrCreateWorkspace(projectId);
    const target = ws.catalog.find(
      (s) =>
        s.id.toLowerCase() === input.skuIdOrCode.toLowerCase() ||
        s.sku.toLowerCase() === input.skuIdOrCode.toLowerCase(),
    );
    if (!target) {
      throw new Error(`SKU "${input.skuIdOrCode}" not found in catalog.`);
    }

    const updated: ProductSku = {
      ...target,
      ...(typeof input.price === 'number' && input.price > 0 ? { price: input.price } : {}),
      ...(typeof input.compareAtPrice === 'number' ? { compareAtPrice: input.compareAtPrice } : {}),
      ...(typeof input.stock === 'number' && input.stock >= 0 ? { stock: Math.round(input.stock) } : {}),
      ...(typeof input.badge === 'string' ? { badge: input.badge } : {}),
      ...(typeof input.title === 'string' && input.title.trim() ? { title: input.title.trim() } : {}),
    };

    ws.catalog = ws.catalog.map((s) => (s.id === updated.id ? updated : s));
    ws.updatedAt = new Date().toISOString();

    const summary = `Updated SKU ${updated.sku} ($${updated.price}, stock=${updated.stock})`;
    this.recordMcpLog(ws, 'update_catalog_sku', summary, { skuId: updated.id, sku: updated.sku });
    this.broadcast(ws.projectId, {
      type: 'workspace:patch',
      projectId: ws.projectId,
      toolName: 'update_catalog_sku',
      summary,
      doc: ws.doc,
      catalog: ws.catalog,
      userPlugins: ws.userPlugins,
      timestamp: ws.updatedAt,
    });

    return updated;
  }

  applyThemeTokens(
    projectId: string,
    patch: Partial<ThemeTokens>,
  ): ThemeTokens {
    const ws = this.getOrCreateWorkspace(projectId);
    const next = cloneDoc(ws.doc);
    next.themeTokens = {
      ...next.themeTokens,
      ...(patch.primaryAction ? { primaryAction: patch.primaryAction } : {}),
      ...(patch.primaryActionText ? { primaryActionText: patch.primaryActionText } : {}),
      ...(patch.surface ? { surface: patch.surface } : {}),
      ...(patch.border ? { border: patch.border } : {}),
      ...(typeof patch.radiusScale === 'number' ? { radiusScale: patch.radiusScale } : {}),
      ...(patch.fontHeading ? { fontHeading: patch.fontHeading } : {}),
      ...(patch.fontBody ? { fontBody: patch.fontBody } : {}),
    };
    ws.doc = next;
    ws.updatedAt = new Date().toISOString();

    const summary = `Applied theme tokens (${Object.keys(patch).join(', ')})`;
    this.recordMcpLog(ws, 'apply_theme_tokens', summary, patch);
    this.broadcast(ws.projectId, {
      type: 'workspace:patch',
      projectId: ws.projectId,
      toolName: 'apply_theme_tokens',
      summary,
      doc: ws.doc,
      catalog: ws.catalog,
      userPlugins: ws.userPlugins,
      timestamp: ws.updatedAt,
    });

    return next.themeTokens;
  }

  addAutomationRule(
    projectId: string,
    input: Omit<StoreAutomationRule, 'id'> & { enabled?: boolean },
  ): StoreAutomationRule {
    const ws = this.getOrCreateWorkspace(projectId);
    const rule: StoreAutomationRule = {
      id: `rule-mcp-${Date.now().toString(36)}`,
      name: input.name,
      enabled: input.enabled ?? true,
      trigger: input.trigger,
      operator: input.operator,
      thresholdValue: input.thresholdValue,
      action: input.action,
      actionPayload: input.actionPayload,
    };
    const next = cloneDoc(ws.doc);
    next.automationRules = [rule, ...(next.automationRules ?? [])];
    ws.doc = next;
    ws.updatedAt = new Date().toISOString();

    const summary = `Added automation rule "${rule.name}" (${rule.trigger} -> ${rule.action})`;
    this.recordMcpLog(ws, 'add_automation_rule', summary, rule);
    this.broadcast(ws.projectId, {
      type: 'workspace:patch',
      projectId: ws.projectId,
      toolName: 'add_automation_rule',
      summary,
      doc: ws.doc,
      catalog: ws.catalog,
      userPlugins: ws.userPlugins,
      timestamp: ws.updatedAt,
    });

    return rule;
  }

  async publishStorefront(
    projectId: string,
    rawSlug?: string,
  ): Promise<{
    slug: string;
    url: string;
    bundleSizeKb: number;
    compileTimeMs: number;
    pluginCount: number;
  }> {
    const ws = this.getOrCreateWorkspace(projectId);
    const cleanSlug =
      (rawSlug || ws.doc.header.brandName || 'kinetic-studio')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '') || 'kinetic-studio';

    const pluginsToBundle = this.getAllPlugins(ws).filter((p) => !p.isSystem);
    const bundleResult = await compilePluginsWithEsbuild(pluginsToBundle);
    const html = generateIsolatedPublishedHtml({
      slug: cleanSlug,
      doc: ws.doc,
      catalog: ws.catalog,
      activePlugins: pluginsToBundle,
      bundleResult,
    });

    const updatedAt = new Date().toISOString();
    this.publishedCache.set(cleanSlug, {
      html,
      bundleJs: bundleResult.bundleJs,
      updatedAt,
    });

    if (this.onPublishPersist) {
      try {
        await this.onPublishPersist({
          slug: cleanSlug,
          doc: ws.doc,
          catalog: ws.catalog,
          pluginsToBundle,
          bundleJs: bundleResult.bundleJs,
          html,
        });
      } catch {
        // non-fatal DB fallback
      }
    }

    const url = `/store/${cleanSlug}`;
    const bundleSizeKb = Number((bundleResult.bundleSizeBytes / 1024).toFixed(1));
    ws.publishedUrl = url;
    ws.updatedAt = updatedAt;

    const summary = `Published live storefront at ${url} (${bundleSizeKb} KB)`;
    this.recordMcpLog(ws, 'publish_storefront', summary, {
      slug: cleanSlug,
      url,
      bundleSizeKb,
      compileTimeMs: bundleResult.compileTimeMs,
    });
    this.broadcast(ws.projectId, {
      type: 'store:published',
      projectId: ws.projectId,
      slug: cleanSlug,
      url,
      bundleSizeKb,
      compileTimeMs: bundleResult.compileTimeMs,
      timestamp: updatedAt,
    });

    return {
      slug: cleanSlug,
      url,
      bundleSizeKb,
      compileTimeMs: bundleResult.compileTimeMs,
      pluginCount: bundleResult.pluginCount,
    };
  }
}

function bumpPatch(version: string): string {
  const parts = version.split('.').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '1.0.1';
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}
