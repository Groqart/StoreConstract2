import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialStoreDocument, PRODUCT_CATALOG } from './initialData';
import {
  buildPluginArchitectPrompt,
  createDefaultRsiMemory,
  criticValidateCroProposal,
  estimateRsiMemoryTokens,
  probePluginEdgeCases,
  pruneRsiMemory,
  recordRsiLesson,
  RSI_MAX_ACTIVE_RULES,
  RSI_MEMORY_TOKEN_BUDGET,
  RsiAutoHealCircuitBreaker,
  runClosedLoopAutoHeal,
  runRsiAutoOptimizeLoop,
  runRsiLogImprovement,
  runRsiPluginGeneration,
  selectRelevantMemoryRules,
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

test('M1: pruneRsiMemory caps 20+ rules to <= 12 rules and <= 600 tokens while removing stale duplicates', () => {
  let memory = createDefaultRsiMemory();
  const distinctTopics = [
    'Use tabular numerals for countdown timer digits in sticky hero bar.',
    'Wrap cart drawer subtotal math with Math.max(0, total) currency rounding.',
    'Highlight free shipping threshold progress bar dynamically above $150.',
    'Render accessible aria-pressed states on colorway swatch selector buttons.',
    'Guard optional product badge text when discountPercent equals zero.',
    'Fallback gracefully to ProductArtwork when customImageUrl fails or is empty.',
    'Expose configurable accentColor hex picker inside card propsSchema.',
    'Disable quick-add CTA button whenever item.stock <= 0 in catalog grid.',
    'Prefer Tailwind grid gap utilities paired with tokens.radiusScale.',
    'Calculate 4x installment split using Math.round(item.price / 4).',
    'Support RTL and bilingual Russian/English label overrides cleanly.',
    'Preserve interactive hover transition timing under 200ms GPU transforms.',
    'Deduplicate repeated promo ticker announcement segments on narrow viewports.',
    'Keep card header height consistent even when subtitle wraps two lines.',
    'Read wishlist toggle state via React useState without browser storage.',
  ];
  distinctTopics.forEach((topic, i) => {
    memory = recordRsiLesson(memory, {
      kind: i % 2 === 0 ? 'pattern' : 'anti-pattern',
      content: topic,
      triggerContext: i % 2 === 0 ? 'runtime_null_sku' : 'jsx_compile',
      utilityScore: 0.45 + (i % 5) * 0.1,
    });
  });
  const lowUtilityTopics = [
    'Ephemeral debug padding tweak alpha.',
    'One-off experimental font weight beta.',
    'Temporary hero contrast override gamma.',
    'Transient checkout divider border delta.',
  ];
  lowUtilityTopics.forEach((txt) => {
    memory = recordRsiLesson(memory, {
      kind: 'anti-pattern',
      content: txt,
      triggerContext: 'jsx_compile',
      utilityScore: 0.15,
    });
  });
  // Semantic duplicate of seed-1
  memory = recordRsiLesson(memory, {
    kind: 'anti-pattern',
    content: 'Never import lucide-react or external icon libraries inside plugins; use inline <svg>.',
    triggerContext: 'sandbox_security',
    utilityScore: 0.85,
  });

  assert.ok(memory.rules.length >= 20);
  const pruned = pruneRsiMemory(memory);
  assert.ok(pruned.rules.length <= RSI_MAX_ACTIVE_RULES);
  assert.ok(estimateRsiMemoryTokens(pruned) <= RSI_MEMORY_TOKEN_BUDGET);
  assert.ok(!pruned.rules.some((r) => r.utilityScore < 0.25 && r.hits <= 1));

  const top5 = selectRelevantMemoryRules(pruned, {
    targetKind: 'card',
    userPrompt: 'Installment badge for product card SKU',
    maxRules: 5,
  });
  assert.ok(top5.length <= 5);

  const doc = createInitialStoreDocument();
  const prompt = buildPluginArchitectPrompt({
    userPrompt: 'Create card installment widget',
    catalog: PRODUCT_CATALOG,
    themeTokens: doc.themeTokens,
    rsiMemory: pruned,
  });
  const memoryLines = prompt
    .split('RSI Skill Memory')[1]
    .split('User Request:')[0]
    .split('\n')
    .filter((l) => l.startsWith('- ['));
  assert.ok(memoryLines.length <= 5);
});

test('M2: rrsi-tournament rejects failing/edge-crash candidates and selects the valid candidate on pass 1', async () => {
  const doc = createInitialStoreDocument();

  // Direct edge-probe check
  const fragileProbe = probePluginEdgeCases({
    propsSchema: [],
    sourceCode: `export default function Fragile({ sku }) {
  return <div>{sku.sizes[0].toUpperCase()} - {sku.compareAtPrice.toFixed(2)}</div>;
}`,
  });
  assert.equal(fragileProbe.ok, false);
  assert.ok(fragileProbe.failures.some((f) => f.includes('empty_sku') || f.includes('stock_zero')));

  let callIdx = 0;
  const result = await runRsiPluginGeneration({
    userPrompt: 'Create a stock urgency card widget',
    catalog: PRODUCT_CATALOG,
    themeTokens: doc.themeTokens,
    rsiMemory: createDefaultRsiMemory(),
    mode: 'rrsi-tournament',
    aiCaller: async () => {
      callIdx += 1;
      if (callIdx === 1) {
        // Candidate A: security violation (document.cookie)
        return {
          provider: 'openai',
          model: 'gpt-4.1',
          toolCalls: [],
          text: '',
          json: {
            name: 'Unsafe Card A',
            description: 'Violates cookie policy',
            category: 'Merchandising',
            targetKind: 'card',
            propsSchema: [],
            sourceCode: `export default function CandA() { const x = document.cookie; return <div>{x}</div>; }`,
          },
        };
      }
      if (callIdx === 2) {
        // Candidate B: crashes on stock === 0 / empty sizes / empty sku
        return {
          provider: 'openai',
          model: 'gpt-4.1',
          toolCalls: [],
          text: '',
          json: {
            name: 'Fragile Card B',
            description: 'Crashes on missing compareAtPrice or empty sizes',
            category: 'Merchandising',
            targetKind: 'card',
            propsSchema: [],
            sourceCode: `export default function CandB({ sku }) {
  return <div>{sku.title} · {sku.compareAtPrice.toFixed(0)} · {sku.sizes[0].toLowerCase()}</div>;
}`,
          },
        };
      }
      // Candidate C: valid, edge-safe, uses useThemeTokens()
      return {
        provider: 'openai',
        model: 'gpt-4.1',
        toolCalls: [],
        text: '',
        json: {
          name: 'Resilient Card C',
          description: 'Defensive card plugin passing all probes',
          category: 'Merchandising',
          targetKind: 'card',
          propsSchema: [{ key: 'skuId', label: 'SKU', type: 'sku-binding', defaultValue: 'sku-01' }],
          sourceCode: `export default function CandC({ props, sku: boundSku }) {
  const { getSkuById } = useCatalog();
  const tokens = useThemeTokens();
  const item = boundSku || getSkuById(props?.skuId);
  if (!item) return null;
  const sizes = Array.isArray(item.sizes) ? item.sizes : [];
  return (
    <div style={{ background: tokens.surface, borderColor: tokens.border }} className="p-3 rounded-lg border">
      <div className="text-xs font-bold">{item.title}</div>
      <div className="text-[11px]">{item.stock === 0 ? 'Sold out' : item.stock + ' in stock'} · {sizes.length} sizes</div>
    </div>
  );
}`,
        },
      };
    },
  });

  assert.equal(result.ok, true);
  assert.equal(result.iterationsUsed, 1);
  assert.equal(result.plugin?.name, 'Resilient Card C');
  assert.equal(result.tournamentResults?.length, 3);
  assert.equal(result.tournamentResults?.find((c) => c.label === 'A')?.status, 'rejected');
  assert.equal(result.tournamentResults?.find((c) => c.label === 'B')?.status, 'rejected');
  assert.equal(result.tournamentResults?.find((c) => c.label === 'C')?.status, 'selected');
});

test('M2: criticValidateCroProposal rejects duplicate SKUs and negative ATC delta; runRsiAutoOptimizeLoop selects valid hypothesis', async () => {
  const doc = createInitialStoreDocument();
  const cardIds = doc.nodes['page-grid'].childrenIds;

  // Critic rejects duplicate SKU assignment
  const dupCritic = criticValidateCroProposal({
    doc,
    catalog: PRODUCT_CATALOG,
    auditResult: {
      summary: 'Duplicate SKU test',
      heroSuggestion: { headline: 'H', subtitle: 'S', ctaLabel: 'Go' },
      cardRecommendations: [
        {
          cardId: cardIds[0],
          skuTitle: 'Dup',
          recommendedPreset: 'quick-order',
          enableBadge: true,
          moveToTop: false,
          replacementSkuId: PRODUCT_CATALOG[1].id, // already bound to cardIds[1]!
          reason: 'Dup',
        },
      ],
    },
  });
  assert.equal(dupCritic.ok, false);
  assert.ok(dupCritic.reasons.some((r) => r.includes('Duplicate SKU')));

  // Critic rejects nonexistent cardId & non-positive lift
  const negCritic = criticValidateCroProposal({
    doc,
    catalog: PRODUCT_CATALOG,
    auditResult: {
      summary: 'Zero lift test',
      heroSuggestion: { headline: 'H', subtitle: 'S', ctaLabel: 'Go' },
      cardRecommendations: [
        {
          cardId: 'card-does-not-exist',
          skuTitle: 'Ghost',
          recommendedPreset: 'minimal',
          enableBadge: false,
          moveToTop: false,
          reason: 'Invalid',
        },
      ],
    },
  });
  assert.equal(negCritic.ok, false);
  assert.ok(negCritic.reasons.some((r) => r.includes('Nonexistent cardId')));
  assert.ok(negCritic.reasons.some((r) => r.includes('No positive Est. ATC% lift')));

  // Multi-hypothesis CRO loop: H1 duplicate SKU (rejected), H2 zero lift (rejected), H3 valid lift (selected)
  let hypCall = 0;
  const proposal = await runRsiAutoOptimizeLoop({
    doc,
    catalog: PRODUCT_CATALOG,
    rsiMemory: createDefaultRsiMemory(),
    aiCaller: async () => {
      hypCall += 1;
      if (hypCall === 1) {
        return {
          provider: 'gemini',
          model: 'gemini-4-hydrogen',
          toolCalls: [],
          text: '',
          json: {
            summary: 'Bad duplicate SKU hypothesis',
            heroSuggestion: { headline: 'A', subtitle: 'B', ctaLabel: 'C' },
            cardRecommendations: [
              {
                cardId: cardIds[0],
                skuTitle: 'Dup',
                recommendedPreset: 'quick-order',
                enableBadge: true,
                moveToTop: false,
                replacementSkuId: PRODUCT_CATALOG[1].id,
                reason: 'Duplicate',
              },
            ],
          },
        };
      }
      if (hypCall === 2) {
        return {
          provider: 'gemini',
          model: 'gemini-4-hydrogen',
          toolCalls: [],
          text: '',
          json: {
            summary: 'Zero lift hypothesis',
            heroSuggestion: { headline: 'A', subtitle: 'B', ctaLabel: 'C' },
            cardRecommendations: [],
          },
        };
      }
      return {
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        toolCalls: [],
        text: '',
        json: {
          summary: 'Valid quick-order merchandising uplift',
          heroSuggestion: { headline: 'Capsule Drop', subtitle: 'Fast Ship', ctaLabel: 'Shop' },
          cardRecommendations: [
            {
              cardId: cardIds[0],
              skuTitle: PRODUCT_CATALOG[0].title,
              recommendedPreset: 'quick-order',
              enableBadge: true,
              moveToTop: true,
              reason: 'Boost ATC on top slot',
            },
          ],
        },
      };
    },
  });

  assert.equal(proposal.hypothesis, 'Valid quick-order merchandising uplift');
  assert.ok(proposal.atcDeltaPct > 0);
  assert.equal(proposal.candidatesEvaluated, 3);
  assert.equal(proposal.rejectedCount, 2);
});

test('M3: Closed-loop auto-heal patches runtime TypeError once, records SIM lesson, and circuit breaker prevents infinite loops', async () => {
  const doc = createInitialStoreDocument();
  const cb = new RsiAutoHealCircuitBreaker(1);
  const brokenPlugin = {
    id: 'user-broken-1',
    name: 'Broken Badge',
    version: '1.0.0',
    author: 'Creator',
    description: 'Crashes on missing price',
    category: 'Custom' as const,
    targetKind: 'section' as const,
    propsSchema: [],
    sourceCode: `export default function Broken({ props }) { return <div>{props.missing.price}</div>; }`,
    isSystem: false,
    isPublic: false,
    updatedAt: '2026-11-29',
  };

  let aiCalls = 0;
  const mockHealAi = async () => {
    aiCalls += 1;
    return {
      provider: 'gemini' as const,
      model: 'gemini-4-hydrogen',
      toolCalls: [],
      text: '',
      json: {
        name: 'Broken Badge',
        description: 'Null-safe badge',
        category: 'Custom',
        targetKind: 'section',
        propsSchema: [],
        sourceCode: `export default function Broken({ props }) {
  const tokens = useThemeTokens();
  return <div style={{ color: tokens.primaryAction }}>{props?.label || 'Safe'}</div>;
}`,
      },
    };
  };

  const firstAttempt = await runClosedLoopAutoHeal({
    plugin: brokenPlugin,
    errorMessage: "TypeError: Cannot read properties of undefined (reading 'price')",
    source: 'PluginRuntime',
    runtimeLogs: [],
    catalog: PRODUCT_CATALOG,
    themeTokens: doc.themeTokens,
    rsiMemory: createDefaultRsiMemory(),
    circuitBreaker: cb,
    aiCaller: mockHealAi,
  });

  assert.equal(firstAttempt.action, 'healed');
  assert.equal(aiCalls, 1);
  assert.equal(firstAttempt.updatedPlugin?.version, '1.0.1');
  assert.equal(firstAttempt.updatedPlugin?.reviewStatus, 'ok');
  assert.ok(firstAttempt.updatedMemory.healedCount >= 1);

  // Second identical error trips circuit breaker without calling AI again
  const secondAttempt = await runClosedLoopAutoHeal({
    plugin: firstAttempt.updatedPlugin!,
    errorMessage: "TypeError: Cannot read properties of undefined (reading 'price')",
    source: 'PluginRuntime',
    runtimeLogs: [],
    catalog: PRODUCT_CATALOG,
    themeTokens: doc.themeTokens,
    rsiMemory: firstAttempt.updatedMemory,
    circuitBreaker: cb,
    aiCaller: mockHealAi,
  });

  assert.equal(secondAttempt.action, 'circuit_open');
  assert.equal(aiCalls, 1);
  assert.equal(secondAttempt.updatedPlugin?.reviewStatus, 'needs_manual_review');
});

