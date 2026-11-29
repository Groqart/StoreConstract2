import test from 'node:test';
import assert from 'node:assert/strict';
import { WorkspaceBridge, WorkspaceStreamEvent } from './workspaceBridge.ts';

test('WorkspaceBridge enforces timing-safe MCP token verification and token rotation', () => {
  const bridge = new WorkspaceBridge();
  const ws = bridge.getOrCreateWorkspace('proj-alpha');
  assert.ok(ws.mcpToken.length >= 32);
  assert.equal(bridge.verifyMcpToken('proj-alpha', ws.mcpToken), true);
  assert.equal(bridge.verifyMcpToken('proj-alpha', 'wrong-token'), false);
  assert.equal(bridge.verifyMcpToken('proj-alpha', ''), false);

  const oldToken = ws.mcpToken;
  const newToken = bridge.regenerateMcpToken('proj-alpha');
  assert.notEqual(newToken, oldToken);
  assert.equal(bridge.verifyMcpToken('proj-alpha', oldToken), false);
  assert.equal(bridge.verifyMcpToken('proj-alpha', newToken), true);
});

test('WorkspaceBridge createOrUpdatePlugin rejects unsafe code, compiles valid JSX with esbuild, mounts on canvas, and emits SSE events', async () => {
  const bridge = new WorkspaceBridge();
  const events: WorkspaceStreamEvent[] = [];
  const unsub = bridge.subscribe('proj-mcp', (evt) => events.push(evt));

  await assert.rejects(
    () =>
      bridge.createOrUpdatePlugin('proj-mcp', {
        name: 'Malicious',
        sourceCode: `export default function X(){ return <div>{document.cookie}</div>; }`,
      }),
    /Security policy rejected/,
  );

  const res = await bridge.createOrUpdatePlugin('proj-mcp', {
    id: 'mcp-countdown',
    name: 'VIP Countdown',
    targetKind: 'section',
    propsSchema: [{ key: 'label', label: 'Label', type: 'text', defaultValue: 'Ends soon' }],
    sourceCode: `export default function VipCountdown({ props }) {
  const tokens = useThemeTokens();
  return <section style={{ background: tokens.primaryAction, color: tokens.primaryActionText }} className="p-4 text-center">{props.label}</section>;
}`,
  });

  assert.equal(res.plugin.id, 'mcp-countdown');
  assert.ok(res.nodeId);
  assert.ok(res.bundleSizeBytes > 50);

  const ws = bridge.getOrCreateWorkspace('proj-mcp');
  assert.ok(ws.doc.pageOrder.includes(res.nodeId!));
  assert.ok(ws.runtimeLogs.some((l) => l.message.includes('[MCP] Tool executed: create_or_update_plugin')));
  assert.ok(events.some((e) => e.type === 'mcp:tool_executed' && e.toolName === 'create_or_update_plugin'));
  assert.ok(events.some((e) => e.type === 'workspace:patch' && e.toolName === 'create_or_update_plugin'));

  unsub();
});

test('WorkspaceBridge updates SKUs, theme tokens, automation rules, and publishes isolated HTML via esbuild', async () => {
  const bridge = new WorkspaceBridge();
  const ws = bridge.getOrCreateWorkspace('proj-ops');
  const targetSku = ws.catalog[0];

  const updatedSku = bridge.updateCatalogSku('proj-ops', {
    skuIdOrCode: targetSku.sku,
    price: 199,
    stock: 7,
    badge: 'MCP Hot',
  });
  assert.equal(updatedSku.price, 199);
  assert.equal(updatedSku.stock, 7);
  assert.equal(updatedSku.badge, 'MCP Hot');

  const tokens = bridge.applyThemeTokens('proj-ops', {
    primaryAction: '#E11D48',
    radiusScale: 12,
  });
  assert.equal(tokens.primaryAction, '#E11D48');
  assert.equal(tokens.radiusScale, 12);

  const rule = bridge.addAutomationRule('proj-ops', {
    name: 'VIP Cart Gift',
    enabled: true,
    trigger: 'onCartTotalChanged',
    operator: 'gt',
    thresholdValue: '150',
    action: 'showPromoTicker',
    actionPayload: 'FREE GIFT UNLOCKED',
  });
  assert.ok(rule.id.startsWith('rule-mcp-'));
  assert.equal(bridge.getOrCreateWorkspace('proj-ops').doc.automationRules?.[0].id, rule.id);

  const pub = await bridge.publishStorefront('proj-ops', 'mcp-test-store');
  assert.equal(pub.slug, 'mcp-test-store');
  assert.equal(pub.url, '/store/mcp-test-store');
  const cached = bridge.getPublishedHtml('mcp-test-store');
  assert.ok(cached && cached.html.includes('<!DOCTYPE html>') || cached?.html.includes('<!doctype html>'));
});
