import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialStoreDocument, PRODUCT_CATALOG } from './initialData';
import {
  createDefaultRsiMemory,
  runRsiAutoOptimizeLoop,
  runRsiLogImprovement,
  runRsiPluginGeneration,
  verifyPluginCandidate,
} from './rsiPluginLoop';

test('verifyPluginCandidate rejects external lucide-react imports, security violations, and invalid JSX', () => {
  const badImport = verifyPluginCandidate({
    propsSchema: [{ key: 'title', label: 'Title', type: 'text', defaultValue: 'Hi' }],
    sourceCode: `import { Sparkles } from 'lucide-react';
export default function Bad({ props }) { return <div>{props.title}</div>; }`,
  });
  assert.equal(badImport.ok, false);
  assert.ok(badImport.errors.some((e) => e.includes('External imports')));

  const badSecurity = verifyPluginCandidate({
    propsSchema: [],
    sourceCode: `export default function BadSec() {
  const c = document.cookie;
  return <div>{c}</div>;
}`,
  });
  assert.equal(badSecurity.ok, false);
  assert.ok(badSecurity.securityViolations.length > 0);

  const badJsx = verifyPluginCandidate({
    propsSchema: [],
    sourceCode: `export default function BrokenJsx() {
  return <div><span>unclosed</div>;
}`,
  });
  assert.equal(badJsx.ok, false);
  assert.ok(typeof badJsx.compileErrorLine === 'number');

  const badInstantiation = verifyPluginCandidate({
    propsSchema: [],
    sourceCode: `const crash = undeclaredTopLevelRef.value;
export default function BadInit() {
  return <div>{crash}</div>;
}`,
  });
  assert.equal(badInstantiation.ok, false);
  assert.ok(badInstantiation.errors.some((e) => e.includes('Sandbox instantiation error')));
});

test('runRsiPluginGeneration self-heals compiler & security errors across iterations and learns RSI anti-patterns', async () => {
  const doc = createInitialStoreDocument();
  let callCount = 0;

  const result = await runRsiPluginGeneration({
    userPrompt: 'Создай виджет калькулятора рассрочки для карточки товара',
    catalog: PRODUCT_CATALOG,
    themeTokens: doc.themeTokens,
    rsiMemory: createDefaultRsiMemory(),
    aiCaller: async (req) => {
      callCount += 1;
      if (callCount === 1) {
        // Pass 1: intentionally violates sandbox (imports lucide-react + reads document.cookie)
        return {
          provider: 'openai',
          model: 'gpt-4.1',
          toolCalls: [],
          text: '',
          json: {
            name: 'Split Pay Badge',
            description: '4x installment widget',
            category: 'Merchandising',
            targetKind: 'card',
            propsSchema: [
              { key: 'skuId', label: 'SKU', type: 'sku-binding', defaultValue: 'sku-01' },
              { key: 'accentColor', label: 'Color', type: 'color', defaultValue: '#10B981' },
            ],
            sourceCode: `import { CreditCard } from 'lucide-react';
export default function SplitPay({ props, sku }) {
  const ck = document.cookie;
  return <div>{ck}</div>;
}`,
          },
        };
      }

      // Pass 2: verify errors were fed back into conversation!
      const lastMsg = req.messages[req.messages.length - 1]?.content ?? '';
      assert.ok(lastMsg.includes('Security violation'));
      assert.ok(lastMsg.includes('External imports'));

      return {
        provider: 'openai',
        model: 'gpt-4.1',
        toolCalls: [],
        text: '',
        json: {
          name: 'Split Pay Badge',
          description: '4x installment calculator for product card',
          category: 'Merchandising',
          targetKind: 'card',
          propsSchema: [
            { key: 'skuId', label: 'SKU', type: 'sku-binding', defaultValue: 'sku-01' },
            { key: 'accentColor', label: 'Accent', type: 'color', defaultValue: '#10B981' },
          ],
          learnedPattern: 'Calculate 4x installment dynamically from item.price / 4 with inline SVG.',
          sourceCode: `export default function SplitPayCard({ props, sku: boundSku }) {
  const { getSkuById } = useCatalog();
  const { addToCart } = useCart();
  const tokens = useThemeTokens();
  const item = boundSku || getSkuById(props.skuId);
  if (!item) return null;
  const part = Math.round(item.price / 4);
  return (
    <div style={{ borderColor: tokens.border, background: tokens.surface }} className="p-3 rounded-lg border">
      <div className="text-xs font-bold">{item.title}</div>
      <div className="text-[11px]" style={{ color: props.accentColor || '#10B981' }}>
        4 x \${part}
      </div>
      <button onClick={() => addToCart(item)} style={{ background: tokens.primaryAction, color: tokens.primaryActionText }}>
        Buy
      </button>
    </div>
  );
}`,
        },
      };
    },
  });

  assert.equal(result.ok, true);
  assert.equal(callCount, 2);
  assert.equal(result.healedCount, 1);
  assert.ok(result.plugin);
  assert.equal(result.plugin.targetKind, 'card');
  assert.ok(result.updatedMemory.successCount >= 1);
  assert.ok(result.updatedMemory.healedCount >= 1);
  assert.ok(
    result.updatedMemory.rules.some((r) => r.content.includes('document.cookie')),
  );
  assert.ok(
    result.updatedMemory.rules.some((r) => r.content.includes('item.price / 4')),
  );
});

test('runRsiLogImprovement patches an existing plugin using runtime Output Log entries', async () => {
  const doc = createInitialStoreDocument();
  const basePlugin = {
    id: 'ai-plugin-1',
    name: 'Flash Bar',
    version: '1.0.0',
    author: 'AI Architect',
    description: 'Promo bar',
    category: 'Marketing' as const,
    targetKind: 'section' as const,
    propsSchema: [{ key: 'title', label: 'Title', type: 'text' as const, defaultValue: 'Sale' }],
    sourceCode: `export default function FlashBar({ props }) { return <div>{props.title}</div>; }`,
    isSystem: false,
    isPublic: false,
    updatedAt: '2026-11-29',
  };

  const res = await runRsiLogImprovement({
    plugin: basePlugin,
    runtimeLogs: [
      {
        id: 'log-1',
        timestamp: '10:00:01',
        level: 'error',
        source: 'PluginSandbox',
        message: 'Cannot read properties of undefined (reading price)',
      },
    ],
    catalog: PRODUCT_CATALOG,
    themeTokens: doc.themeTokens,
    rsiMemory: createDefaultRsiMemory(),
    aiCaller: async (req) => {
      const promptText = req.messages[0]?.content ?? '';
      assert.ok(promptText.includes('Cannot read properties of undefined'));
      return {
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        toolCalls: [],
        text: '',
        json: {
          name: 'Flash Bar',
          description: 'Guarded promo bar',
          category: 'Marketing',
          targetKind: 'section',
          propsSchema: basePlugin.propsSchema,
          sourceCode: `export default function FlashBar({ props }) {
  const tokens = useThemeTokens();
  return <section style={{ background: tokens.primaryAction, color: tokens.primaryActionText }} className="px-4 py-2 text-xs">{props?.title || 'Drop Live'}</section>;
}`,
        },
      };
    },
  });

  assert.equal(res.ok, true);
  assert.equal(res.plugin?.version, '1.0.1');
  assert.equal(res.plugin?.id, 'ai-plugin-1');
});

test('runRsiAutoOptimizeLoop calculates projected ATC% and monthly revenue lift', async () => {
  const doc = createInitialStoreDocument();
  const firstCardId = doc.nodes['page-grid'].childrenIds[0];
  const proposal = await runRsiAutoOptimizeLoop({
    doc,
    catalog: PRODUCT_CATALOG,
    rsiMemory: createDefaultRsiMemory(),
    aiCaller: async () => ({
      provider: 'gemini',
      model: 'gemini-4-hydrogen',
      toolCalls: [],
      text: '',
      json: {
        summary: 'Enable quick-order and badge on top card to boost ATC.',
        heroSuggestion: {
          headline: 'Drop 04 — Fast Dispatch',
          subtitle: 'Limited capsule stock',
          ctaLabel: 'Shop Fast',
        },
        cardRecommendations: [
          {
            cardId: firstCardId,
            skuTitle: 'Aeroknit Runner',
            recommendedPreset: 'quick-order',
            enableBadge: true,
            moveToTop: true,
            reason: 'High intent SKU benefits from 1-click size selector',
          },
        ],
      },
    }),
  });

  assert.ok(proposal.projectedAtc >= proposal.baselineAtc);
  assert.ok(proposal.estimatedMonthlyLiftUsd >= 0);
  assert.equal(proposal.optimizedDoc.cards[firstCardId].preset, 'quick-order');
});
