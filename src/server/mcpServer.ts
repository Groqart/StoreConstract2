import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { STORE_PLUGIN_SDK_DOCS } from '../engine/rsiPluginLoop.ts';
import { COMMUNITY_SEED_PLUGINS, SYSTEM_PLUGINS } from '../engine/systemPlugins.ts';
import type { WorkspaceBridge } from './workspaceBridge.ts';

export function createStoreMcpServer(bridge: WorkspaceBridge, projectId: string): McpServer {
  const server = new McpServer({
    name: 'store-engine-2',
    version: '2.0.0',
  });

  // Resource 1: store://document/ast
  server.registerResource(
    'store-document-ast',
    'store://document/ast',
    {
      title: 'StoreDocument AST',
      description: 'Current storefront sections, cards, theme tokens, and automation rules.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const ws = bridge.getOrCreateWorkspace(projectId);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(ws.doc, null, 2),
          },
        ],
      };
    },
  );

  // Resource 2: store://catalog/skus
  server.registerResource(
    'store-catalog-skus',
    'store://catalog/skus',
    {
      title: 'Catalog SKUs & Analytics',
      description: 'All catalog SKUs, stock levels, pricing, and conversion analytics.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const ws = bridge.getOrCreateWorkspace(projectId);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(ws.catalog, null, 2),
          },
        ],
      };
    },
  );

  // Resource 3: store://plugins/sdk
  server.registerResource(
    'store-plugins-sdk',
    'store://plugins/sdk',
    {
      title: 'Store Plugin SDK & Examples',
      description: 'Store Engine 2.0 sandbox SDK documentation and reference plugins.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const examples = [SYSTEM_PLUGINS[2], COMMUNITY_SEED_PLUGINS[0]].map((p) => ({
        id: p.id,
        name: p.name,
        targetKind: p.targetKind,
        propsSchema: p.propsSchema,
        sourceCode: p.sourceCode,
      }));
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(
              {
                sdkDocs: STORE_PLUGIN_SDK_DOCS,
                examples,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  // Resource 4: store://logs/runtime
  server.registerResource(
    'store-logs-runtime',
    'store://logs/runtime',
    {
      title: 'Runtime & Webhook Logs',
      description: 'Recent browser Output Log, plugin errors, webhooks, and MCP tool executions.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const ws = bridge.getOrCreateWorkspace(projectId);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(ws.runtimeLogs, null, 2),
          },
        ],
      };
    },
  );

  // Tool 1: create_or_update_plugin
  server.registerTool(
    'create_or_update_plugin',
    {
      title: 'Create or Update Storefront Plugin',
      description:
        'Creates or updates a React JSX storefront plugin, validates security policy, compiles with esbuild, and mounts it live onto the storefront canvas.',
      inputSchema: {
        id: z.string().optional().describe('Optional plugin ID to update an existing plugin'),
        name: z.string().describe('Display name of the plugin'),
        description: z.string().optional().describe('Short description'),
        category: z
          .enum(['Catalog', 'Marketing', 'Merchandising', 'Social Proof', 'Custom'])
          .optional(),
        targetKind: z.enum(['section', 'card']).optional().describe('section or card'),
        sourceCode: z.string().describe('React JSX component source code with export default function'),
        propsSchema: z
          .array(
            z.object({
              key: z.string(),
              label: z.string(),
              labelRu: z.string().optional(),
              type: z.enum(['text', 'number', 'color', 'boolean', 'select', 'sku-binding']),
              defaultValue: z.union([z.string(), z.number(), z.boolean()]),
            }),
          )
          .optional()
          .describe('Inspector property schema array'),
        mountOnCanvas: z.boolean().optional().describe('Mount onto active storefront page (default true)'),
        targetCardId: z.string().optional().describe('Optional card ID when targetKind is card'),
      },
    },
    async (args) => {
      try {
        const res = await bridge.createOrUpdatePlugin(projectId, {
          id: args.id,
          name: args.name,
          description: args.description,
          category: args.category,
          targetKind: args.targetKind,
          sourceCode: args.sourceCode,
          propsSchema: args.propsSchema,
          mountOnCanvas: args.mountOnCanvas,
          targetCardId: args.targetCardId,
        });
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  ok: true,
                  pluginId: res.plugin.id,
                  name: res.plugin.name,
                  version: res.plugin.version,
                  nodeId: res.nodeId,
                  bundleSizeBytes: res.bundleSizeBytes,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: err instanceof Error ? err.message : 'Failed to create/update plugin',
            },
          ],
        };
      }
    },
  );

  // Tool 2: update_catalog_sku
  server.registerTool(
    'update_catalog_sku',
    {
      title: 'Update Catalog SKU',
      description: 'Update price, compareAtPrice, stock, badge, or title for a catalog SKU.',
      inputSchema: {
        skuIdOrCode: z.string().describe('SKU id (e.g. "sku-01") or SKU code (e.g. "KIN-AIR-01")'),
        price: z.number().positive().optional(),
        compareAtPrice: z.number().positive().optional(),
        stock: z.number().int().min(0).optional(),
        badge: z.string().optional(),
        title: z.string().optional(),
      },
    },
    async (args) => {
      try {
        const updated = bridge.updateCatalogSku(projectId, args);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ ok: true, sku: updated }, null, 2),
            },
          ],
        };
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: err instanceof Error ? err.message : 'Failed to update catalog SKU',
            },
          ],
        };
      }
    },
  );

  // Tool 3: apply_theme_tokens
  server.registerTool(
    'apply_theme_tokens',
    {
      title: 'Apply Theme Tokens',
      description: 'Update storefront design tokens (colors, border radius, and typography).',
      inputSchema: {
        primaryAction: z.string().optional().describe('Hex color for primary CTA buttons'),
        primaryActionText: z.string().optional().describe('Hex color for primary CTA text'),
        surface: z.string().optional().describe('Card surface hex color'),
        border: z.string().optional().describe('Border hex color'),
        radiusScale: z.number().min(0).max(28).optional().describe('Border radius in px'),
        fontHeading: z.enum(['Outfit', 'Plus Jakarta Sans']).optional(),
        fontBody: z.enum(['Plus Jakarta Sans', 'JetBrains Mono']).optional(),
      },
    },
    async (args) => {
      const updated = bridge.applyThemeTokens(projectId, args);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ ok: true, themeTokens: updated }, null, 2),
          },
        ],
      };
    },
  );

  // Tool 4: add_automation_rule
  server.registerTool(
    'add_automation_rule',
    {
      title: 'Add Event Logic Rule',
      description: 'Adds a storefront automation rule to Event Logic (When -> Do).',
      inputSchema: {
        name: z.string(),
        enabled: z.boolean().optional(),
        trigger: z.enum([
          'onCartTotalChanged',
          'onProductStockLow',
          'onPromoApplied',
          'onPageLoad',
        ]),
        operator: z.enum(['gt', 'lt', 'eq', 'contains']),
        thresholdValue: z.string(),
        action: z.enum([
          'showPromoTicker',
          'switchCardPreset',
          'applyFreeShipping',
          'highlightSection',
        ]),
        actionPayload: z.string(),
      },
    },
    async (args) => {
      const rule = bridge.addAutomationRule(projectId, {
        ...args,
        enabled: args.enabled ?? true,
      });
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ ok: true, rule }, null, 2),
          },
        ],
      };
    },
  );

  // Tool 5: publish_storefront
  server.registerTool(
    'publish_storefront',
    {
      title: 'Publish Production Storefront',
      description:
        'Runs esbuild production compilation for all active plugins and publishes the live storefront at /store/:slug.',
      inputSchema: {
        slug: z.string().optional().describe('Optional URL slug for the storefront'),
      },
    },
    async (args) => {
      try {
        const result = await bridge.publishStorefront(projectId, args.slug);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ ok: true, ...result }, null, 2),
            },
          ],
        };
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: err instanceof Error ? err.message : 'Failed to publish storefront',
            },
          ],
        };
      }
    },
  );

  return server;
}
