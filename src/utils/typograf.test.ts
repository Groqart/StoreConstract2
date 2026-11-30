import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTypograf } from './typograf.ts';

test('applyTypograf replaces spaces after short Russian prepositions with nbsp', () => {
  const result = applyTypograf('Доставка в Москву и по России для всех');
  assert.equal(result, 'Доставка в\u00A0Москву и\u00A0по\u00A0России для\u00A0всех');
});

test('applyTypograf handles consecutive short words and English prepositions', () => {
  const ru = applyTypograf('Товар и в наличии у нас');
  assert.ok(ru.includes('и\u00A0в\u00A0наличии'));
  assert.ok(ru.includes('у\u00A0нас'));

  const en = applyTypograf('Crafted in a studio for the best fit');
  assert.ok(en.includes('in\u00A0a\u00A0studio'));
  assert.ok(en.includes('for\u00A0the\u00A0best'));
});

test('applyTypograf converts straight quotes to guillemets for Cyrillic and curly for Latin, and formats em-dash', () => {
  const ru = applyTypograf('Коллекция "Монолит" - хит сезона');
  assert.equal(ru, 'Коллекция «Монолит»\u00A0— хит сезона');

  const en = applyTypograf('Edition "Zero" -- limited run');
  assert.equal(en, 'Edition “Zero”\u00A0— limited run');
});
