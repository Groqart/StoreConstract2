import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileNoCodePrimitivesToPlugin,
  createBuilderPrimitive,
} from './noCodeBlockBuilder.ts';
import { validatePluginCodeSecurity } from './pluginEngine.ts';

test('compileNoCodePrimitivesToPlugin generates valid, security-clean JSX and propsSchema', () => {
  const primitives = [
    createBuilderPrimitive('badge'),
    createBuilderPrimitive('heading'),
    createBuilderPrimitive('text'),
    createBuilderPrimitive('timer'),
    createBuilderPrimitive('button'),
  ];
  const result = compileNoCodePrimitivesToPlugin({
    blockName: 'Flash Capsule Promo',
    primitives,
    accentColor: '#DC2626',
  });

  assert.ok(result.sourceCode.includes('export default function FlashCapsulePromo'));
  assert.ok(result.sourceCode.includes('addToCart'));
  assert.ok(result.sourceCode.includes('setInterval'));
  assert.ok(result.propsSchema.length >= 8);

  const sec = validatePluginCodeSecurity(result.sourceCode);
  assert.equal(sec.valid, true);
});
