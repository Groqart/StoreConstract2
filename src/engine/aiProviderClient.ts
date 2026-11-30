import type {
  AiMerchandisingAuditResult,
  AiProviderConfig,
  AiProviderId,
} from './types.ts';

export const BYOK_STORAGE_KEY = 'store-engine-byok-v1';

export interface AiProviderMeta {
  id: AiProviderId;
  label: string;
  keyPlaceholder: string;
  docsHint: string;
  models: { id: string; label: string }[];
}

export const AI_PROVIDER_CATALOG: Record<AiProviderId, AiProviderMeta> = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    keyPlaceholder: 'AIzaSy...',
    docsHint: 'Uses your Gemini key (or server fallback if left blank)',
    models: [
      { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Fast & Tool Calling)' },
      { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Advanced Coding)' },
      { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Deep Reasoning)' },
      { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite' },
    ],
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    keyPlaceholder: 'sk-proj-...',
    docsHint: 'Direct BYOK via OpenAI Chat Completions API',
    models: [
      { id: 'gpt-4.1', label: 'GPT-4.1' },
      { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
      { id: 'gpt-4o', label: 'GPT-4o' },
      { id: 'o4-mini', label: 'o4-mini' },
    ],
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic Claude',
    keyPlaceholder: 'sk-ant-api03-...',
    docsHint: 'Direct BYOK via Anthropic Messages API',
    models: [
      { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4' },
      { id: 'claude-3-7-sonnet-20250219', label: 'Claude 3.7 Sonnet' },
      { id: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku' },
    ],
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    keyPlaceholder: 'sk-or-v1-...',
    docsHint: 'Multi-model routing via OpenRouter API',
    models: [
      { id: 'anthropic/claude-sonnet-4', label: 'Claude Sonnet 4 (OpenRouter)' },
      { id: 'openai/gpt-4.1', label: 'GPT-4.1 (OpenRouter)' },
      { id: 'google/gemini-2.5-pro', label: 'Gemini 2.5 Pro (OpenRouter)' },
      { id: 'deepseek/deepseek-r1', label: 'DeepSeek R1 (OpenRouter)' },
    ],
  },
};

export function getDefaultAiProviderConfig(provider: AiProviderId = 'gemini'): AiProviderConfig {
  return {
    provider,
    model: AI_PROVIDER_CATALOG[provider].models[0].id,
    apiKey: '',
  };
}

export function loadByokConfig(): AiProviderConfig {
  if (typeof window === 'undefined' || !window.localStorage) {
    return getDefaultAiProviderConfig('gemini');
  }
  try {
    const raw = window.localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return getDefaultAiProviderConfig('gemini');
    const parsed = JSON.parse(raw) as Partial<AiProviderConfig>;
    const provider: AiProviderId =
      parsed.provider && parsed.provider in AI_PROVIDER_CATALOG
        ? parsed.provider
        : 'gemini';
    return {
      provider,
      model: parsed.model?.trim() || AI_PROVIDER_CATALOG[provider].models[0].id,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : undefined,
    };
  } catch {
    return getDefaultAiProviderConfig('gemini');
  }
}

export function saveByokConfig(config: AiProviderConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota failures
  }
}

export function clearByokKey(current: AiProviderConfig): AiProviderConfig {
  const next: AiProviderConfig = { ...current, apiKey: '' };
  saveByokConfig(next);
  return next;
}

export interface UnifiedToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface UnifiedImageAttachment {
  mimeType: string;
  dataBase64: string;
}

export interface UnifiedChatMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  images?: UnifiedImageAttachment[];
  toolCallId?: string;
  toolName?: string;
}

export interface UnifiedAiRequest {
  systemPrompt?: string;
  messages: UnifiedChatMessage[];
  jsonSchema?: {
    name: string;
    schema: Record<string, unknown>;
  };
  tools?: UnifiedToolDefinition[];
  maxTokens?: number;
}

export interface UnifiedToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface UnifiedAiResponse {
  text: string;
  json?: unknown;
  toolCalls: UnifiedToolCall[];
  provider: AiProviderId;
  model: string;
  usedServerFallback?: boolean;
}

export function extractJsonFromText(raw: string): unknown | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  try {
    return JSON.parse(trimmed);
  } catch {
    // Try fenced code block extraction
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // continue to brace matching
    }
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export function buildOpenAiCompatiblePayload(
  model: string,
  req: UnifiedAiRequest,
): Record<string, unknown> {
  const messages: Record<string, unknown>[] = [];
  if (req.systemPrompt) {
    messages.push({ role: 'system', content: req.systemPrompt });
  }
  for (const m of req.messages) {
    if (m.role === 'tool') {
      messages.push({
        role: 'tool',
        tool_call_id: m.toolCallId || 'call_1',
        content: m.content,
      });
    } else if (m.images && m.images.length > 0) {
      messages.push({
        role: m.role,
        content: [
          { type: 'text', text: m.content },
          ...m.images.map((img) => ({
            type: 'image_url',
            image_url: { url: `data:${img.mimeType};base64,${img.dataBase64}` },
          })),
        ],
      });
    } else {
      messages.push({ role: m.role, content: m.content });
    }
  }

  const payload: Record<string, unknown> = {
    model,
    messages,
  };

  if (req.maxTokens) {
    payload.max_tokens = req.maxTokens;
  }

  if (req.jsonSchema) {
    payload.response_format = {
      type: 'json_schema',
      json_schema: {
        name: req.jsonSchema.name,
        strict: false,
        schema: req.jsonSchema.schema,
      },
    };
  }

  if (req.tools && req.tools.length > 0) {
    payload.tools = req.tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));
  }

  return payload;
}

export function parseOpenAiCompatibleResponse(
  raw: any,
  provider: AiProviderId,
  model: string,
  expectJson = false,
): UnifiedAiResponse {
  const choice = raw?.choices?.[0];
  const msg = choice?.message ?? {};
  const text = typeof msg.content === 'string' ? msg.content : '';
  const rawCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];

  const toolCalls: UnifiedToolCall[] = rawCalls.map((tc: any, idx: number) => {
    let parsedArgs: Record<string, unknown> = {};
    const rawArgs = tc?.function?.arguments;
    if (typeof rawArgs === 'string') {
      try {
        parsedArgs = JSON.parse(rawArgs);
      } catch {
        parsedArgs = { raw: rawArgs };
      }
    } else if (rawArgs && typeof rawArgs === 'object') {
      parsedArgs = rawArgs;
    }
    return {
      id: String(tc?.id || `call_${idx + 1}`),
      name: String(tc?.function?.name || ''),
      arguments: parsedArgs,
    };
  });

  return {
    text,
    json: expectJson ? extractJsonFromText(text) : undefined,
    toolCalls,
    provider,
    model,
  };
}

export function buildAnthropicPayload(
  model: string,
  req: UnifiedAiRequest,
): Record<string, unknown> {
  const messages = req.messages.map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content:
      m.images && m.images.length > 0
        ? [
            ...m.images.map((img) => ({
              type: 'image',
              source: {
                type: 'base64',
                media_type: img.mimeType,
                data: img.dataBase64,
              },
            })),
            { type: 'text', text: m.content },
          ]
        : m.content,
  }));

  const payload: Record<string, unknown> = {
    model,
    max_tokens: req.maxTokens ?? 4096,
    messages,
  };

  let systemText = req.systemPrompt ?? '';
  if (req.jsonSchema) {
    systemText = [
      systemText,
      `Respond strictly with valid JSON matching this JSON Schema (no markdown fences):\n${JSON.stringify(req.jsonSchema.schema)}`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }
  if (systemText) {
    payload.system = systemText;
  }

  if (req.tools && req.tools.length > 0) {
    payload.tools = req.tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters,
    }));
  }

  return payload;
}

export function parseAnthropicResponse(
  raw: any,
  model: string,
  expectJson = false,
): UnifiedAiResponse {
  const contentBlocks = Array.isArray(raw?.content) ? raw.content : [];
  const textParts: string[] = [];
  const toolCalls: UnifiedToolCall[] = [];

  for (const block of contentBlocks) {
    if (block?.type === 'text' && typeof block.text === 'string') {
      textParts.push(block.text);
    } else if (block?.type === 'tool_use') {
      toolCalls.push({
        id: String(block.id || `tool_${toolCalls.length + 1}`),
        name: String(block.name || ''),
        arguments: (block.input && typeof block.input === 'object' ? block.input : {}) as Record<
          string,
          unknown
        >,
      });
    }
  }

  const text = textParts.join('\n').trim();
  return {
    text,
    json: expectJson ? extractJsonFromText(text) : undefined,
    toolCalls,
    provider: 'anthropic',
    model,
  };
}

export async function callUnifiedAi(
  request: UnifiedAiRequest,
  config?: AiProviderConfig,
  options?: { allowServerFallback?: boolean },
): Promise<UnifiedAiResponse> {
  const active = config ?? loadByokConfig();
  const allowServerFallback = options?.allowServerFallback ?? true;

  if (!active.apiKey.trim() && (!allowServerFallback || active.provider !== 'gemini')) {
    throw new Error(
      `API key is required for ${AI_PROVIDER_CATALOG[active.provider].label}. Enter your BYOK key first.`,
    );
  }

  const res = await fetch('/api/ai/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: active.provider,
      model: active.model,
      apiKey: active.apiKey.trim(),
      baseUrl: active.baseUrl?.trim() || undefined,
      allowServerFallback,
      request,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `AI request failed with status ${res.status}`);
  }

  return data as UnifiedAiResponse;
}

export async function testAiConnection(
  config: AiProviderConfig,
): Promise<{
  ok: boolean;
  provider: AiProviderId;
  model: string;
  reply: string;
  latencyMs: number;
  usedServerFallback: boolean;
}> {
  const started = Date.now();
  const hasUserKey = Boolean(config.apiKey.trim());
  const response = await callUnifiedAi(
    {
      systemPrompt: 'You are verifying an API connection. Reply concisely in one short sentence.',
      messages: [
        {
          role: 'user',
          content: 'Confirm connection OK and echo your active model role in under 12 words.',
        },
      ],
      maxTokens: 120,
    },
    config,
    { allowServerFallback: !hasUserKey && config.provider === 'gemini' },
  );

  return {
    ok: true,
    provider: response.provider,
    model: response.model,
    reply: response.text || 'Connection verified.',
    latencyMs: Math.max(1, Date.now() - started),
    usedServerFallback: Boolean(response.usedServerFallback),
  };
}

export interface MerchandisingAuditPayload {
  storeName: string;
  hero: { headline: string; subtitle: string; ctaLabel: string };
  dynamicRules: {
    sourceMode: string;
    categoryFilter: string;
    sortBy: string;
    hideOutOfStock: boolean;
    limit: number;
  };
  cards: {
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
  }[];
  fullCatalog: {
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
  }[];
}

export const MERCHANDISING_AUDIT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    heroSuggestion: {
      type: 'object',
      properties: {
        headline: { type: 'string' },
        subtitle: { type: 'string' },
        ctaLabel: { type: 'string' },
      },
      required: ['headline', 'subtitle', 'ctaLabel'],
    },
    cardRecommendations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          cardId: { type: 'string' },
          skuTitle: { type: 'string' },
          recommendedPreset: {
            type: 'string',
            enum: ['minimal', 'marketplace', 'quick-order', 'editorial'],
          },
          enableBadge: { type: 'boolean' },
          moveToTop: { type: 'boolean' },
          replacementSkuId: { type: 'string' },
          replacementSkuTitle: { type: 'string' },
          reason: { type: 'string' },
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
};

export async function runMerchandisingAuditWithAi(
  payload: MerchandisingAuditPayload,
  config?: AiProviderConfig,
): Promise<{ result: AiMerchandisingAuditResult; provider: AiProviderId; model: string; usedServerFallback?: boolean }> {
  const active = config ?? loadByokConfig();

  // If user configured a custom BYOK key (or non-Gemini provider), route through unified BYOK client
  if (active.apiKey.trim() || active.provider !== 'gemini') {
    const reserveSkus = payload.fullCatalog.filter(
      (s) => !payload.cards.some((c) => c.sku.toLowerCase() === s.sku.toLowerCase()),
    );
    const prompt = [
      `You are a senior e-commerce CRO & visual merchandising strategist reviewing "${payload.storeName}".`,
      `Hero: Headline="${payload.hero.headline}", Subtitle="${payload.hero.subtitle}", CTA="${payload.hero.ctaLabel}"`,
      `Grid: mode=${payload.dynamicRules.sourceMode}, category=${payload.dynamicRules.categoryFilter}, sort=${payload.dynamicRules.sortBy}, hideOutOfStock=${payload.dynamicRules.hideOutOfStock}, limit=${payload.dynamicRules.limit}`,
      `Current Product Cards:`,
      ...payload.cards.map(
        (c, idx) =>
          `${idx + 1}. [${c.cardId}] ${c.title} (${c.sku}) | $${c.price} | Stock: ${c.stock} | Preset: ${c.preset} | Views: ${c.views} | ATC: ${c.addToCartRate}% | Rev: $${c.revenue}`,
      ),
      ...(reserveSkus.length > 0
        ? [
            `Reserve Catalog SKUs:`,
            ...reserveSkus.map(
              (s) =>
                `- [${s.id}] ${s.title} (${s.sku}) | $${s.price} | Stock: ${s.stock} | ATC: ${s.addToCartRate}% | Rev: $${s.revenue}`,
            ),
          ]
        : []),
      `Return valid JSON matching the schema: summary (2 sentences), heroSuggestion, and up to 3 cardRecommendations referencing only real cardIds/replacementSkuIds above.`,
    ].join('\n');

    const res = await callUnifiedAi(
      {
        systemPrompt:
          'Respond strictly as valid JSON matching the requested schema. Reference only real cardIds and replacementSkuIds provided in the prompt.',
        messages: [{ role: 'user', content: prompt }],
        jsonSchema: {
          name: 'merchandising_audit',
          schema: MERCHANDISING_AUDIT_JSON_SCHEMA,
        },
      },
      active,
      { allowServerFallback: false },
    );

    const parsed = (res.json ?? extractJsonFromText(res.text)) as AiMerchandisingAuditResult | undefined;
    if (!parsed || !parsed.summary || !parsed.heroSuggestion || !Array.isArray(parsed.cardRecommendations)) {
      throw new Error('Model did not return valid merchandising audit JSON.');
    }
    return {
      result: parsed,
      provider: res.provider,
      model: res.model,
      usedServerFallback: res.usedServerFallback,
    };
  }

  // Fallback to server-side Gemini endpoint
  const res = await fetch('/api/ai/merchandising-audit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }
  return {
    result: data as AiMerchandisingAuditResult,
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    usedServerFallback: true,
  };
}
