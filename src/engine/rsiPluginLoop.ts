import {
  AiMerchandisingAuditResult,
  AiProviderConfig,
  ProductSku,
  RsiMemory,
  RsiMemoryRule,
  StoreDocument,
  StorePlugin,
  ThemeTokens,
} from './types';
import {
  compilePluginJsx,
  extractDefaultPropsFromSchema,
  parsePropsSchemaJson,
  validatePluginCodeSecurity,
} from './pluginEngine';
import {
  applyAiRecommendationsToDoc,
  computeEstimatedStorefrontAtc,
  estimateMonthlyRevenueLift,
} from './storeEngine';
import {
  callUnifiedAi,
  extractJsonFromText,
  MERCHANDISING_AUDIT_JSON_SCHEMA,
  UnifiedAiRequest,
  UnifiedAiResponse,
} from './aiProviderClient';
import type { LogEntry } from './eventLogger';

export const STORE_PLUGIN_SDK_DOCS = `
Store Engine 2.0 Plugin Sandbox SDK:
- Export a single default React function component:
  export default function MyPlugin({ props, sku }) { ... }
- Globals ALREADY injected in sandbox scope (DO NOT import external packages like lucide-react, framer-motion, or axios):
  - React, useState, useEffect, useMemo
  - useCatalog(): { catalog: ProductSku[], getSkuById: (id?: string) => ProductSku | undefined }
  - useCart(): { cart: CartItem[], itemCount: number, addToCart: (sku: ProductSku, size?: string, variantId?: string) => void }
  - useThemeTokens(): { primaryAction, primaryActionText, surface, border, radiusScale, fontHeading, fontBody }
  - navigate(page: 'home' | 'pdp' | 'checkout', skuId?: string): void
  - <ProductArtwork sku={sku} className="..." />
- ProductSku fields: { id, sku, title, category, price, compareAtPrice?, badge?, sizes: string[], stock, analytics: { views, addToCartRate, revenue } }
- Target Kinds:
  - "section": standalone storefront banner/widget section
  - "card": replaces a product card in the grid (receives bound \`sku\` prop directly and \`props.skuId\`)
- Props Schema: JSON array of fields that auto-render in the Right Inspector:
  [{ "key": "title", "label": "Title", "type": "text" | "number" | "color" | "boolean" | "select" | "sku-binding", "defaultValue": ... }]
- Security Policy (STRICT):
  - NEVER use document.cookie, localStorage, sessionStorage, window.parent, window.top, eval(), new Function(), XMLHttpRequest, WebSocket, document.write, <script>, or fetch("https://...").
  - NEVER import lucide-react or external icon packages; use clean inline <svg> or text symbols.
  - Style exclusively with Tailwind utility classes and inline style={{ ... }} bound to themeTokens/props.
`.trim();

export function createDefaultRsiMemory(): RsiMemory {
  return {
    rules: [
      {
        id: 'rsi-seed-1',
        kind: 'anti-pattern',
        content: 'Do not import lucide-react or external libraries inside plugins; use inline <svg> or Unicode icons.',
        createdAt: '2026-11-29',
        hits: 3,
      },
      {
        id: 'rsi-seed-2',
        kind: 'pattern',
        content: 'Always guard optional sku (`const item = boundSku || getSkuById(props.skuId); if (!item) return null;`) and style primary actions with useThemeTokens().',
        createdAt: '2026-11-29',
        hits: 2,
      },
    ],
    successCount: 0,
    healedCount: 0,
    lastUpdatedAt: '2026-11-29',
  };
}

export function recordRsiLesson(
  memory: RsiMemory,
  lesson: Omit<RsiMemoryRule, 'id' | 'createdAt' | 'hits'>,
): RsiMemory {
  const normalized = lesson.content.trim().toLowerCase();
  if (!normalized) return memory;
  const today = new Date().toISOString().slice(0, 10);
  const existing = memory.rules.find(
    (r) => r.content.trim().toLowerCase() === normalized,
  );
  if (existing) {
    return {
      ...memory,
      rules: memory.rules.map((r) =>
        r.id === existing.id ? { ...r, hits: r.hits + 1 } : r,
      ),
      lastUpdatedAt: today,
    };
  }
  const nextRule: RsiMemoryRule = {
    id: `rsi-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`,
    kind: lesson.kind,
    content: lesson.content.trim(),
    sourcePluginName: lesson.sourcePluginName,
    createdAt: today,
    hits: 1,
  };
  return {
    ...memory,
    rules: [nextRule, ...memory.rules].slice(0, 24),
    lastUpdatedAt: today,
  };
}

export interface PluginVerificationResult {
  ok: boolean;
  errors: string[];
  compileErrorLine?: number;
  securityViolations: string[];
}

export function verifyPluginCandidate(candidate: {
  sourceCode?: string;
  propsSchema?: unknown;
}): PluginVerificationResult {
  const errors: string[] = [];
  const sourceCode = typeof candidate.sourceCode === 'string' ? candidate.sourceCode : '';

  if (!sourceCode.trim()) {
    errors.push('sourceCode is empty.');
  }

  // Validate propsSchema
  const schemaCheck = parsePropsSchemaJson(JSON.stringify(candidate.propsSchema ?? []));
  if (schemaCheck.error) {
    errors.push(`propsSchema error: ${schemaCheck.error}`);
  }

  // Check forbidden external imports (lucide-react, etc.)
  const externalImportMatches = sourceCode.match(/^\s*import\s+[\s\S]*?from\s+['"]([^'"]+)['"]/gm);
  if (externalImportMatches && externalImportMatches.length > 0) {
    errors.push(
      `External imports are not bundled in plugin sandbox (${externalImportMatches[0].trim()}). Use sandbox globals (useCatalog, useCart, useThemeTokens, ProductArtwork) and inline <svg>.`,
    );
  }

  // Security validation
  const sec = validatePluginCodeSecurity(sourceCode);
  if (!sec.valid) {
    errors.push(...sec.violations.map((v) => `Security violation: ${v}`));
  }

  // JSX / TypeScript compilation via Babel
  let compileErrorLine: number | undefined;
  const compileRes = compilePluginJsx(sourceCode, 'AiGeneratedPlugin.tsx');
  if (compileRes.error || !compileRes.compiledCode) {
    compileErrorLine = compileRes.error?.line;
    errors.push(
      `JSX compile error${compileErrorLine ? ` at line ${compileErrorLine}` : ''}: ${
        compileRes.error?.message || 'Empty compilation result'
      }`,
    );
  } else if (!compileRes.compiledCode.includes('__PluginDefaultExport__')) {
    errors.push('Plugin must declare `export default function ComponentName({ props, sku }) { ... }`.');
  } else {
    try {
      const factory = new Function(
        'React',
        'useState',
        'useEffect',
        'useMemo',
        'useCatalog',
        'useCart',
        'useThemeTokens',
        'navigate',
        'ProductArtwork',
        'document',
        'window',
        'localStorage',
        'sessionStorage',
        'globalThis',
        compileRes.compiledCode,
      );
      const dummyHook = () => ({});
      const comp = factory(
        { createElement: () => null, Fragment: Symbol('Fragment') },
        (v: unknown) => [v, () => {}],
        () => {},
        (fn: () => unknown) => fn(),
        () => ({ catalog: [], getSkuById: () => undefined }),
        () => ({ cart: [], itemCount: 0, addToCart: () => {} }),
        dummyHook,
        () => {},
        () => null,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
      );
      if (typeof comp !== 'function') {
        errors.push('Plugin must export a default React component function.');
      }
    } catch (err) {
      errors.push(
        `Sandbox instantiation error: ${err instanceof Error ? err.message : 'Failed to instantiate plugin'}`,
      );
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    compileErrorLine,
    securityViolations: sec.violations,
  };
}

export function extractAntiPatternRuleFromErrors(errors: string[]): string | null {
  return extractAntiPatternRulesFromErrors(errors)[0] ?? null;
}

export function extractAntiPatternRulesFromErrors(errors: string[]): string[] {
  const joined = errors.join(' ');
  const rules: string[] = [];
  if (/lucide-react|external imports/i.test(joined)) {
    rules.push('Never import lucide-react or external packages inside plugins; render inline <svg> icons instead.');
  }
  if (/document\.cookie/i.test(joined)) {
    rules.push('Never access document.cookie inside plugins; use sandbox hooks only.');
  }
  if (/localStorage|sessionStorage/i.test(joined)) {
    rules.push('Never access localStorage or sessionStorage inside plugins; keep UI state in React useState.');
  }
  if (/eval|Function/i.test(joined)) {
    rules.push('Never use eval() or new Function() inside plugin components.');
  }
  if (/External fetch/i.test(joined)) {
    rules.push('Never call fetch() to external http(s) URLs from plugins; read data from useCatalog() or props.');
  }
  if (/JSX compile error/i.test(joined)) {
    rules.push('Ensure all JSX tags are balanced, TypeScript syntax is clean, and export default function Plugin({ props, sku }) is returned.');
  }
  if (rules.length === 0 && errors[0]) {
    rules.push(`Avoid: ${errors[0].slice(0, 140)}`);
  }
  return rules;
}

export interface RsiStepLog {
  iteration: number;
  phase: 'generate' | 'verify' | 'heal' | 'passed' | 'failed';
  message: string;
  errors?: string[];
}

export const GENERATED_PLUGIN_JSON_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    description: { type: 'string' },
    category: {
      type: 'string',
      enum: ['Catalog', 'Marketing', 'Merchandising', 'Social Proof', 'Custom'],
    },
    targetKind: {
      type: 'string',
      enum: ['section', 'card'],
    },
    propsSchema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          label: { type: 'string' },
          labelRu: { type: 'string' },
          type: {
            type: 'string',
            enum: ['text', 'number', 'color', 'boolean', 'select', 'sku-binding'],
          },
          defaultValue: { type: ['string', 'number', 'boolean'] },
        },
        required: ['key', 'label', 'type', 'defaultValue'],
      },
    },
    sourceCode: { type: 'string' },
    learnedPattern: { type: 'string' },
  },
  required: ['name', 'description', 'category', 'targetKind', 'propsSchema', 'sourceCode'],
};

export function buildPluginArchitectPrompt(params: {
  userPrompt: string;
  catalog: ProductSku[];
  themeTokens: ThemeTokens;
  rsiMemory: RsiMemory;
  existingPlugin?: StorePlugin | null;
  runtimeLogs?: LogEntry[];
}): string {
  const { userPrompt, catalog, themeTokens, rsiMemory, existingPlugin, runtimeLogs } = params;
  const skuSummary = catalog
    .slice(0, 8)
    .map(
      (s) =>
        `- ${s.id} (${s.sku}): "${s.title}" | ${s.category} | $${s.price}${
          s.compareAtPrice ? ` (was $${s.compareAtPrice})` : ''
        } | stock=${s.stock} | ATC=${s.analytics.addToCartRate}%`,
    )
    .join('\n');

  const memoryBlock =
    rsiMemory.rules.length > 0
      ? rsiMemory.rules
          .slice(0, 10)
          .map((r) => `- [${r.kind.toUpperCase()}] ${r.content}`)
          .join('\n')
      : '- No prior memory rules yet.';

  const logsBlock =
    runtimeLogs && runtimeLogs.length > 0
      ? runtimeLogs
          .slice(-12)
          .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.source}: ${l.message}`)
          .join('\n')
      : '';

  return [
    `You are the Store Engine 2.0 AI Plugin Architect.`,
    ``,
    STORE_PLUGIN_SDK_DOCS,
    ``,
    `Active Theme Tokens:`,
    JSON.stringify(themeTokens),
    ``,
    `Storefront Catalog SKUs (first 8):`,
    skuSummary,
    ``,
    `RSI Skill Memory (learned patterns & anti-patterns you MUST obey):`,
    memoryBlock,
    ...(existingPlugin
      ? [
          ``,
          `Existing Plugin To Modify/Patch:`,
          `Name: ${existingPlugin.name} | targetKind: ${existingPlugin.targetKind}`,
          `propsSchema: ${JSON.stringify(existingPlugin.propsSchema)}`,
          `sourceCode:\n${existingPlugin.sourceCode}`,
        ]
      : []),
    ...(logsBlock
      ? [
          ``,
          `Recent Output Log / Runtime Telemetry:`,
          logsBlock,
        ]
      : []),
    ``,
    `User Request:`,
    userPrompt,
    ``,
    `Respond ONLY with valid JSON matching the schema: { name, description, category, targetKind, propsSchema, sourceCode, learnedPattern }.`,
    `If the request targets a product card (e.g. installment badge/calculator on a product card), set targetKind="card", include a sku-binding field with key "skuId", and use \`const item = boundSku || getSkuById(props.skuId);\`.`,
  ].join('\n');
}

export type UnifiedAiCaller = (
  request: UnifiedAiRequest,
  config?: AiProviderConfig,
) => Promise<UnifiedAiResponse>;

export interface RsiGenerationResult {
  ok: boolean;
  plugin?: StorePlugin;
  steps: RsiStepLog[];
  updatedMemory: RsiMemory;
  iterationsUsed: number;
  healedCount: number;
  error?: string;
}

export async function runRsiPluginGeneration(params: {
  userPrompt: string;
  catalog: ProductSku[];
  themeTokens: ThemeTokens;
  rsiMemory: RsiMemory;
  byokConfig?: AiProviderConfig;
  existingPlugin?: StorePlugin | null;
  runtimeLogs?: LogEntry[];
  maxHealingIterations?: number;
  aiCaller?: UnifiedAiCaller;
  onStep?: (step: RsiStepLog) => void;
}): Promise<RsiGenerationResult> {
  const {
    userPrompt,
    catalog,
    themeTokens,
    byokConfig,
    existingPlugin,
    runtimeLogs,
    maxHealingIterations = 3,
    aiCaller = (req, cfg) => callUnifiedAi(req, cfg, { allowServerFallback: true }),
    onStep,
  } = params;

  let memory = params.rsiMemory;
  const steps: RsiStepLog[] = [];
  let healedThisRun = 0;

  const pushStep = (step: RsiStepLog) => {
    steps.push(step);
    onStep?.(step);
  };

  const basePrompt = buildPluginArchitectPrompt({
    userPrompt,
    catalog,
    themeTokens,
    rsiMemory: memory,
    existingPlugin,
    runtimeLogs,
  });

  const conversation: UnifiedAiRequest['messages'] = [
    { role: 'user', content: basePrompt },
  ];

  for (let iteration = 1; iteration <= maxHealingIterations + 1; iteration++) {
    pushStep({
      iteration,
      phase: iteration === 1 ? 'generate' : 'heal',
      message:
        iteration === 1
          ? 'Generating plugin sourceCode + propsSchema...'
          : `Self-healing pass #${iteration - 1}: fixing compiler/security findings...`,
    });

    let aiResp: UnifiedAiResponse;
    try {
      aiResp = await aiCaller(
        {
          systemPrompt:
            'You are an expert React/TypeScript storefront plugin architect. Output strictly valid JSON matching the schema without extra prose.',
          messages: conversation,
          jsonSchema: {
            name: 'store_plugin_artifact',
            schema: GENERATED_PLUGIN_JSON_SCHEMA,
          },
        },
        byokConfig,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI provider call failed.';
      pushStep({ iteration, phase: 'failed', message: msg });
      return {
        ok: false,
        steps,
        updatedMemory: memory,
        iterationsUsed: iteration,
        healedCount: healedThisRun,
        error: msg,
      };
    }

    const rawCandidate = (aiResp.json ?? extractJsonFromText(aiResp.text)) as
      | {
          name?: string;
          description?: string;
          category?: StorePlugin['category'];
          targetKind?: 'section' | 'card';
          propsSchema?: unknown;
          sourceCode?: string;
          learnedPattern?: string;
        }
      | undefined;

    if (!rawCandidate || typeof rawCandidate !== 'object') {
      const errMsg = 'Model response was not valid JSON matching the plugin schema.';
      pushStep({ iteration, phase: 'verify', message: errMsg, errors: [errMsg] });
      conversation.push({ role: 'assistant', content: aiResp.text || '{}' });
      conversation.push({
        role: 'user',
        content: `Verification failed: ${errMsg}\nReturn ONLY raw JSON with { name, description, category, targetKind, propsSchema, sourceCode }.`,
      });
      continue;
    }

    const verification = verifyPluginCandidate({
      sourceCode: rawCandidate.sourceCode,
      propsSchema: rawCandidate.propsSchema,
    });

    if (verification.ok) {
      const parsedSchema = parsePropsSchemaJson(JSON.stringify(rawCandidate.propsSchema ?? []));
      const pluginId = existingPlugin && !existingPlugin.isSystem
        ? existingPlugin.id
        : `ai-plugin-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;

      const plugin: StorePlugin = {
        id: pluginId,
        name: rawCandidate.name?.trim() || existingPlugin?.name || 'AI Custom Plugin',
        version: existingPlugin && !existingPlugin.isSystem ? bumpPatchVersion(existingPlugin.version) : '1.0.0',
        author: 'AI Architect (RSI)',
        description: rawCandidate.description?.trim() || userPrompt.slice(0, 120),
        category: rawCandidate.category || 'Custom',
        targetKind: rawCandidate.targetKind === 'card' ? 'card' : 'section',
        basePluginId: existingPlugin?.id ?? null,
        propsSchema: parsedSchema.schema ?? [],
        sourceCode: rawCandidate.sourceCode!.trim(),
        defaultStyles: {},
        isSystem: false,
        isPublic: false,
        updatedAt: new Date().toISOString().slice(0, 10),
      };

      if (rawCandidate.learnedPattern?.trim()) {
        memory = recordRsiLesson(memory, {
          kind: 'pattern',
          content: rawCandidate.learnedPattern.trim(),
          sourcePluginName: plugin.name,
        });
      }

      memory = {
        ...memory,
        successCount: memory.successCount + 1,
        healedCount: memory.healedCount + healedThisRun,
        lastUpdatedAt: new Date().toISOString().slice(0, 10),
      };

      pushStep({
        iteration,
        phase: 'passed',
        message: `Passed Babel JSX compile, propsSchema validation, and sandbox security check (${plugin.name} v${plugin.version}).`,
      });

      return {
        ok: true,
        plugin,
        steps,
        updatedMemory: memory,
        iterationsUsed: iteration,
        healedCount: healedThisRun,
      };
    }

    // Verification failed: extract RSI anti-pattern lessons & prepare healing feedback
    healedThisRun += 1;
    const lessons = extractAntiPatternRulesFromErrors(verification.errors);
    for (const lesson of lessons) {
      memory = recordRsiLesson(memory, {
        kind: 'anti-pattern',
        content: lesson,
        sourcePluginName: rawCandidate.name,
      });
    }

    pushStep({
      iteration,
      phase: 'verify',
      message: `Found ${verification.errors.length} issue(s); sending diagnostics back to model...`,
      errors: verification.errors,
    });

    const numberedSource = (rawCandidate.sourceCode ?? '')
      .split('\n')
      .map((line, idx) => `${idx + 1}: ${line}`)
      .join('\n');

    conversation.push({
      role: 'assistant',
      content: JSON.stringify(rawCandidate),
    });
    conversation.push({
      role: 'user',
      content: [
        `Verification failed with these exact errors:`,
        ...verification.errors.map((e) => `- ${e}`),
        ``,
        `Offending sourceCode with line numbers:`,
        numberedSource,
        ``,
        `Fix the exact lines and schema errors above. Remember: NO external imports (use inline <svg>), NO document.cookie/localStorage/eval/external fetch, and export default function Plugin({ props, sku }). Return full corrected JSON.`,
      ].join('\n'),
    });
  }

  return {
    ok: false,
    steps,
    updatedMemory: memory,
    iterationsUsed: maxHealingIterations + 1,
    healedCount: healedThisRun,
    error: 'Self-healing loop exhausted maximum iterations without a clean build.',
  };
}

function bumpPatchVersion(version: string): string {
  const parts = version.split('.').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '1.0.1';
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

export async function runRsiLogImprovement(params: {
  plugin: StorePlugin;
  runtimeLogs: LogEntry[];
  catalog: ProductSku[];
  themeTokens: ThemeTokens;
  rsiMemory: RsiMemory;
  byokConfig?: AiProviderConfig;
  userNote?: string;
  aiCaller?: UnifiedAiCaller;
  onStep?: (step: RsiStepLog) => void;
}): Promise<RsiGenerationResult> {
  const relevantLogs = params.runtimeLogs.slice(-15);
  const prompt = [
    `Inspect the runtime Output Logs below and improve/fix the existing plugin "${params.plugin.name}".`,
    params.userNote ? `Additional user instruction: ${params.userNote}` : '',
    `Ensure zero runtime exceptions (guard missing sku/array fields), clean responsive styling, and pass all sandbox security checks.`,
  ]
    .filter(Boolean)
    .join('\n');

  return runRsiPluginGeneration({
    userPrompt: prompt,
    catalog: params.catalog,
    themeTokens: params.themeTokens,
    rsiMemory: params.rsiMemory,
    byokConfig: params.byokConfig,
    existingPlugin: params.plugin,
    runtimeLogs: relevantLogs,
    aiCaller: params.aiCaller,
    onStep: params.onStep,
  });
}

export interface RsiAutoOptimizeProposal {
  hypothesis: string;
  auditResult: AiMerchandisingAuditResult;
  baselineAtc: number;
  projectedAtc: number;
  atcDeltaPct: number;
  estimatedMonthlyLiftUsd: number;
  projectedMonthlyRevenueUsd: number;
  optimizedDoc: StoreDocument;
  generatedPlugin?: StorePlugin;
}

export async function runRsiAutoOptimizeLoop(params: {
  doc: StoreDocument;
  catalog: ProductSku[];
  rsiMemory: RsiMemory;
  byokConfig?: AiProviderConfig;
  aiCaller?: UnifiedAiCaller;
}): Promise<RsiAutoOptimizeProposal> {
  const {
    doc,
    catalog,
    byokConfig,
    aiCaller = (req, cfg) => callUnifiedAi(req, cfg, { allowServerFallback: true }),
  } = params;

  const baselineAtc = computeEstimatedStorefrontAtc(doc, catalog);
  const gridCardIds = doc.nodes['page-grid']?.childrenIds ?? [];
  const cardSummaries = gridCardIds.map((cid) => {
    const card = doc.cards[cid];
    const sku = catalog.find((s) => s.id === card?.skuId) ?? catalog[0];
    return `${cid}: ${sku.title} (${sku.sku}) | $${sku.price} | stock=${sku.stock} | preset=${card?.preset} | views=${sku.analytics.views} | ATC=${sku.analytics.addToCartRate}%`;
  });

  const reserveSkus = catalog.filter(
    (s) => !gridCardIds.some((cid) => doc.cards[cid]?.skuId === s.id),
  );

  const prompt = [
    `You are an autonomous CRO RSI Optimizer for "${doc.header.brandName}".`,
    `Baseline Est. ATC: ${baselineAtc}%`,
    `Hero: "${doc.hero.headline}" | "${doc.hero.subtitle}" | CTA "${doc.hero.ctaLabel}"`,
    `Current Grid Cards:\n${cardSummaries.join('\n')}`,
    reserveSkus.length > 0
      ? `Reserve SKUs available to swap into underperforming slots:\n${reserveSkus
          .map((s) => `- ${s.id}: ${s.title} | $${s.price} | stock=${s.stock} | ATC=${s.analytics.addToCartRate}% | rev=$${s.analytics.revenue}`)
          .join('\n')}`
      : '',
    `Propose a high-impact optimization to increase Est. ATC% and Monthly Revenue (use quick-order presets on high-intent/low-stock SKUs, enable badges, move top ATC SKUs up, or swap weak/out-of-stock SKUs with strong reserve SKUs).`,
    `Return valid JSON matching the merchandising audit schema.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const res = await aiCaller(
    {
      systemPrompt:
        'Respond strictly as valid JSON matching the merchandising audit schema. Use only real cardIds and replacementSkuIds from the prompt.',
      messages: [{ role: 'user', content: prompt }],
      jsonSchema: {
        name: 'rsi_auto_optimize',
        schema: MERCHANDISING_AUDIT_JSON_SCHEMA,
      },
    },
    byokConfig,
  );

  const parsed = (res.json ?? extractJsonFromText(res.text)) as AiMerchandisingAuditResult | undefined;
  if (!parsed || !parsed.summary || !parsed.heroSuggestion || !Array.isArray(parsed.cardRecommendations)) {
    throw new Error('RSI Auto-Optimize received invalid JSON from AI provider.');
  }

  const optimizedDoc = applyAiRecommendationsToDoc(doc, parsed, catalog);
  const projectedAtc = computeEstimatedStorefrontAtc(optimizedDoc, catalog);
  const lift = estimateMonthlyRevenueLift(doc, optimizedDoc, catalog);

  return {
    hypothesis: parsed.summary,
    auditResult: parsed,
    baselineAtc,
    projectedAtc,
    atcDeltaPct: lift.atcDeltaPct,
    estimatedMonthlyLiftUsd: lift.estimatedMonthlyLiftUsd,
    projectedMonthlyRevenueUsd: lift.projectedMonthlyRevenueUsd,
    optimizedDoc,
  };
}

export function buildDefaultPluginProps(plugin: StorePlugin): Record<string, any> {
  return extractDefaultPropsFromSchema(plugin.propsSchema);
}
