import { GoogleGenAI, Type } from '@google/genai';
import {
  buildAnthropicPayload,
  buildOpenAiCompatiblePayload,
  extractJsonFromText,
  parseAnthropicResponse,
  parseOpenAiCompatibleResponse,
  type UnifiedAiRequest,
  type UnifiedAiResponse,
  type UnifiedToolCall,
} from '../engine/aiProviderClient.ts';
import type { AiProviderId } from '../engine/types.ts';

export const FREEMIUM_DAILY_QUOTA_LIMIT = 15;

const freemiumUsageByKey = new Map<string, { day: string; count: number }>();

function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getFreemiumQuotaStatus(quotaKey: string, now = new Date()): {
  limit: number;
  used: number;
  remaining: number;
  day: string;
} {
  const day = getUtcDayKey(now);
  const entry = freemiumUsageByKey.get(quotaKey);
  const used = entry && entry.day === day ? entry.count : 0;
  return {
    limit: FREEMIUM_DAILY_QUOTA_LIMIT,
    used,
    remaining: Math.max(0, FREEMIUM_DAILY_QUOTA_LIMIT - used),
    day,
  };
}

export function consumeFreemiumQuota(quotaKey: string, now = new Date()): {
  allowed: boolean;
  limit: number;
  used: number;
  remaining: number;
} {
  const day = getUtcDayKey(now);
  const entry = freemiumUsageByKey.get(quotaKey);
  const currentCount = entry && entry.day === day ? entry.count : 0;
  if (currentCount >= FREEMIUM_DAILY_QUOTA_LIMIT) {
    return {
      allowed: false,
      limit: FREEMIUM_DAILY_QUOTA_LIMIT,
      used: currentCount,
      remaining: 0,
    };
  }
  const nextCount = currentCount + 1;
  freemiumUsageByKey.set(quotaKey, { day, count: nextCount });
  return {
    allowed: true,
    limit: FREEMIUM_DAILY_QUOTA_LIMIT,
    used: nextCount,
    remaining: Math.max(0, FREEMIUM_DAILY_QUOTA_LIMIT - nextCount),
  };
}

export function resetFreemiumQuotaForTests() {
  freemiumUsageByKey.clear();
}

export class FreemiumQuotaExceededError extends Error {
  statusCode = 429;
  constructor() {
    super(`Free daily AI quota reached (${FREEMIUM_DAILY_QUOTA_LIMIT}/day). Add your own BYOK key in AI Settings for unlimited requests.`);
    this.name = 'FreemiumQuotaExceededError';
  }
}

function convertJsonSchemaToGeminiType(typeVal: unknown): Type {
  if (Array.isArray(typeVal)) {
    const firstNonNull = typeVal.find((t) => t !== 'null');
    return convertJsonSchemaToGeminiType(firstNonNull ?? 'string');
  }
  switch (String(typeVal || '').toLowerCase()) {
    case 'object':
      return Type.OBJECT;
    case 'array':
      return Type.ARRAY;
    case 'number':
      return Type.NUMBER;
    case 'integer':
      return Type.INTEGER;
    case 'boolean':
      return Type.BOOLEAN;
    default:
      return Type.STRING;
  }
}

function toGeminiSchema(schema: Record<string, any>): Record<string, any> {
  const type = convertJsonSchemaToGeminiType(schema.type);
  const out: Record<string, any> = { type };
  if (schema.description) out.description = schema.description;
  if (Array.isArray(schema.enum)) out.enum = schema.enum;
  if (type === Type.OBJECT && schema.properties && typeof schema.properties === 'object') {
    const props: Record<string, any> = {};
    for (const [k, v] of Object.entries(schema.properties)) {
      if (v && typeof v === 'object') {
        props[k] = toGeminiSchema(v as Record<string, any>);
      }
    }
    out.properties = props;
    if (Array.isArray(schema.required)) {
      out.required = schema.required;
    }
  }
  if (type === Type.ARRAY && schema.items && typeof schema.items === 'object') {
    out.items = toGeminiSchema(schema.items as Record<string, any>);
  }
  return out;
}

export async function routeUnifiedAiCompletion(params: {
  provider: AiProviderId;
  model: string;
  apiKey?: string;
  baseUrl?: string;
  allowServerFallback?: boolean;
  quotaKey?: string;
  request: UnifiedAiRequest;
}): Promise<UnifiedAiResponse> {
  const { provider, model, request } = params;
  const userKey = typeof params.apiKey === 'string' ? params.apiKey.trim() : '';
  const allowServerFallback = params.allowServerFallback !== false;

  if (provider === 'gemini') {
    const resolvedKey = userKey || (allowServerFallback ? process.env.GEMINI_API_KEY?.trim() || '' : '');
    if (!resolvedKey) {
      throw new Error(
        userKey
          ? 'Gemini API key is empty.'
          : 'No Gemini BYOK key provided and server GEMINI_API_KEY is not configured.',
      );
    }

    if (!userKey) {
      const qKey = params.quotaKey?.trim() || 'anon-local';
      const quota = consumeFreemiumQuota(qKey);
      if (!quota.allowed) {
        throw new FreemiumQuotaExceededError();
      }
    }

    const ai = new GoogleGenAI({
      apiKey: resolvedKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const contents = request.messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts:
        m.images && m.images.length > 0
          ? [
              { text: m.content },
              ...m.images.map((img) => ({
                inlineData: {
                  mimeType: img.mimeType,
                  data: img.dataBase64,
                },
              })),
            ]
          : [{ text: m.content }],
    }));

    const config: Record<string, any> = {};
    if (request.systemPrompt) {
      config.systemInstruction = request.systemPrompt;
    }
    if (request.jsonSchema) {
      config.responseMimeType = 'application/json';
      config.responseSchema = toGeminiSchema(request.jsonSchema.schema);
    }
    if (request.tools && request.tools.length > 0) {
      config.tools = [
        {
          functionDeclarations: request.tools.map((t) => ({
            name: t.name,
            description: t.description,
            parameters: toGeminiSchema(t.parameters),
          })),
        },
      ];
    }

    const response = await ai.models.generateContent({
      model: model || 'gemini-4-hydrogen',
      contents,
      config,
    });

    const text = (response.text ?? '').trim();
    const rawFnCalls = (response as any).functionCalls;
    const toolCalls: UnifiedToolCall[] = Array.isArray(rawFnCalls)
      ? rawFnCalls.map((fc: any, idx: number) => ({
          id: `gem_call_${idx + 1}`,
          name: String(fc.name || ''),
          arguments: (fc.args && typeof fc.args === 'object' ? fc.args : {}) as Record<
            string,
            unknown
          >,
        }))
      : [];

    return {
      text,
      json: request.jsonSchema ? extractJsonFromText(text) : undefined,
      toolCalls,
      provider: 'gemini',
      model: model || 'gemini-4-hydrogen',
      usedServerFallback: !userKey,
    };
  }

  if (!userKey) {
    throw new Error(`API key is required for ${provider}. Add your key in AI / BYOK settings.`);
  }

  if (provider === 'openai' || provider === 'openrouter') {
    const defaultEndpoint =
      provider === 'openrouter'
        ? 'https://openrouter.ai/api/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
    const endpoint = params.baseUrl?.trim()
      ? `${params.baseUrl.replace(/\/$/, '')}/chat/completions`
      : defaultEndpoint;

    const payload = buildOpenAiCompatiblePayload(model, request);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${userKey}`,
    };
    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = process.env.APP_URL || 'http://localhost:3000';
      headers['X-Title'] = 'Store Engine 2.0';
    }

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const raw = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg =
        (raw as any)?.error?.message ||
        (raw as any)?.message ||
        `${provider} returned HTTP ${resp.status}`;
      throw new Error(msg);
    }
    return parseOpenAiCompatibleResponse(raw, provider, model, Boolean(request.jsonSchema));
  }

  if (provider === 'anthropic') {
    const endpoint = params.baseUrl?.trim()
      ? `${params.baseUrl.replace(/\/$/, '')}/messages`
      : 'https://api.anthropic.com/v1/messages';
    const payload = buildAnthropicPayload(model, request);

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': userKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(payload),
    });
    const raw = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg =
        (raw as any)?.error?.message ||
        (raw as any)?.message ||
        `Anthropic returned HTTP ${resp.status}`;
      throw new Error(msg);
    }
    return parseAnthropicResponse(raw, model, Boolean(request.jsonSchema));
  }

  throw new Error(`Unsupported AI provider: ${String(provider)}`);
}
