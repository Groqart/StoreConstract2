import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_PROVIDER_CATALOG,
  buildAnthropicPayload,
  buildOpenAiCompatiblePayload,
  extractJsonFromText,
  getDefaultAiProviderConfig,
  parseAnthropicResponse,
  parseOpenAiCompatibleResponse,
} from './aiProviderClient';

test('AI_PROVIDER_CATALOG exposes default models for all 4 BYOK providers', () => {
  const providers = ['gemini', 'openai', 'anthropic', 'openrouter'] as const;
  for (const p of providers) {
    assert.ok(AI_PROVIDER_CATALOG[p].models.length >= 3);
    const def = getDefaultAiProviderConfig(p);
    assert.equal(def.provider, p);
    assert.equal(def.model, AI_PROVIDER_CATALOG[p].models[0].id);
    assert.equal(def.apiKey, '');
  }
});

test('buildOpenAiCompatiblePayload & parseOpenAiCompatibleResponse handle tool calls and structured JSON', () => {
  const payload = buildOpenAiCompatiblePayload('gpt-4.1', {
    systemPrompt: 'System guidance',
    messages: [{ role: 'user', content: 'Optimize storefront' }],
    jsonSchema: {
      name: 'audit',
      schema: { type: 'object', properties: { ok: { type: 'boolean' } } },
    },
    tools: [
      {
        name: 'update_sku',
        description: 'Update price',
        parameters: { type: 'object', properties: { price: { type: 'number' } } },
      },
    ],
  });

  assert.equal(payload.model, 'gpt-4.1');
  assert.equal((payload.messages as any[])[0].role, 'system');
  assert.equal((payload.response_format as any).type, 'json_schema');
  assert.equal((payload.tools as any[])[0].function.name, 'update_sku');

  const parsed = parseOpenAiCompatibleResponse(
    {
      choices: [
        {
          message: {
            content: '```json\n{"ok":true,"note":"done"}\n```',
            tool_calls: [
              {
                id: 'tc_1',
                type: 'function',
                function: { name: 'update_sku', arguments: '{"price":149}' },
              },
            ],
          },
        },
      ],
    },
    'openai',
    'gpt-4.1',
    true,
  );

  assert.equal(parsed.provider, 'openai');
  assert.deepEqual(parsed.json, { ok: true, note: 'done' });
  assert.equal(parsed.toolCalls.length, 1);
  assert.equal(parsed.toolCalls[0].name, 'update_sku');
  assert.equal(parsed.toolCalls[0].arguments.price, 149);
});

test('buildAnthropicPayload & parseAnthropicResponse extract tool_use blocks and text JSON', () => {
  const payload = buildAnthropicPayload('claude-sonnet-4-20250514', {
    systemPrompt: 'Act as architect',
    messages: [{ role: 'user', content: 'Build widget' }],
    jsonSchema: { name: 'plugin', schema: { type: 'object' } },
    tools: [
      {
        name: 'apply_tokens',
        description: 'Apply tokens',
        parameters: { type: 'object', properties: { primaryAction: { type: 'string' } } },
      },
    ],
  });

  assert.equal(payload.model, 'claude-sonnet-4-20250514');
  assert.ok(String(payload.system).includes('Act as architect'));
  assert.ok(String(payload.system).includes('JSON Schema'));
  assert.equal((payload.tools as any[])[0].name, 'apply_tokens');

  const parsed = parseAnthropicResponse(
    {
      content: [
        { type: 'text', text: 'Here is the JSON: {"status":"ready"}' },
        {
          type: 'tool_use',
          id: 'toolu_01',
          name: 'apply_tokens',
          input: { primaryAction: '#2563EB' },
        },
      ],
    },
    'claude-sonnet-4-20250514',
    true,
  );

  assert.equal(parsed.provider, 'anthropic');
  assert.deepEqual(parsed.json, { status: 'ready' });
  assert.equal(parsed.toolCalls.length, 1);
  assert.equal(parsed.toolCalls[0].arguments.primaryAction, '#2563EB');
});

test('extractJsonFromText handles plain JSON, markdown fenced JSON, and embedded objects', () => {
  assert.deepEqual(extractJsonFromText('{"a":1}'), { a: 1 });
  assert.deepEqual(extractJsonFromText('```json\n{"b":"two"}\n```'), { b: 'two' });
  assert.deepEqual(extractJsonFromText('Prefix text {"c":true} trailing'), { c: true });
  assert.equal(extractJsonFromText('no json here'), undefined);
});
