import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialStoreDocument, PRODUCT_CATALOG } from './initialData';
import {
  THEME_PRESETS,
  NICHE_STARTER_KITS,
  STOCK_MEDIA_LIBRARY,
  applyThemePresetToDocument,
  createNicheStarterWorkspace,
  buildPromptBasedStore,
  buildDocumentFromAiJson,
  applyAiCopyUpgradeFallback,
  applyAiPaletteHarmonizeFallback,
  generateStyleMatchedFallbackPlugin,
} from './presets';
import { compilePluginForSandbox, validatePluginCodeSecurity } from './pluginEngine';

test('THEME_PRESETS cover all 4 design systems and applyThemePresetToDocument updates canvas, text, surface, and radius', () => {
  assert.equal(THEME_PRESETS.length, 4);
  const base = createInitialStoreDocument();

  const dark = applyThemePresetToDocument(base, 'dark-tech');
  assert.equal(dark.themeTokens.canvasBg, '#09090B');
  assert.equal(dark.themeTokens.surface, '#141417');
  assert.equal(dark.themeTokens.primaryAction, '#3B82F6');
  assert.equal(dark.themeTokens.fontBody, 'JetBrains Mono');
  assert.equal(dark.themeTokens.cardStyle, 'dark-tech');

  const luxury = applyThemePresetToDocument(dark, 'soft-luxury');
  assert.equal(luxury.themeTokens.canvasBg, '#FAF7F2');
  assert.equal(luxury.themeTokens.radiusScale, 16);
  assert.equal(luxury.themeTokens.motionPreset, 'editorial');

  const brutal = applyThemePresetToDocument(luxury, 'high-contrast-brutalism');
  assert.equal(brutal.themeTokens.radiusScale, 0);
  assert.equal(brutal.themeTokens.border, '#000000');
  assert.equal(brutal.themeTokens.cardStyle, 'brutalism');
});

test('NICHE_STARTER_KITS and createNicheStarterWorkspace produce filled 6-SKU storefronts for every niche', () => {
  assert.equal(NICHE_STARTER_KITS.length, 4);
  for (const kit of NICHE_STARTER_KITS) {
    const ws = createNicheStarterWorkspace(kit.id, 'ru');
    assert.ok(ws.doc.header.brandName.length > 0);
    assert.ok(ws.doc.hero.headline.length > 0);
    assert.ok(ws.catalog.length >= 6);
    assert.ok(ws.doc.nodes['page-grid'].childrenIds.length >= 6);
  }

  const tech = createNicheStarterWorkspace('tech-gadgets', 'en');
  assert.equal(tech.doc.themeTokens.themePresetId, 'dark-tech');
  assert.equal(tech.doc.themeTokens.canvasBg, '#09090B');
  assert.ok(tech.catalog.every((s) => Boolean(s.customImageUrl)));
});

test('buildPromptBasedStore and buildDocumentFromAiJson synthesize cohesive theme + 6+ catalog items', () => {
  const pottery = buildPromptBasedStore('Магазин авторской керамики в скандинавском стиле', 'ru');
  assert.equal(pottery.doc.themeTokens.themePresetId, 'soft-luxury');
  assert.ok(pottery.catalog.length >= 6);
  assert.ok(pottery.doc.ogTitle && pottery.doc.ogTitle.length > 0);

  const custom = buildPromptBasedStore('Boutique mechanical watch studio', 'en');
  assert.ok(custom.catalog.length === 6);
  assert.ok(custom.doc.hero.headline.toLowerCase().includes('watch'));

  const aiBuilt = buildDocumentFromAiJson(
    {
      storeName: 'LUMINA AUDIO',
      brandName: 'LUMINA',
      headline: 'Precision Planar Acoustics',
      subtitle: 'Hand-calibrated studio drivers.',
      ctaLabel: 'Shop Audio',
      themePresetId: 'dark-tech',
      nicheImageCategory: 'Tech',
      products: [
        { title: 'Lumina X1', category: 'Headphones', price: 420, badge: 'New' },
        { title: 'Lumina DAC', category: 'Audio', price: 210 },
      ],
    },
    'en',
  );
  assert.equal(aiBuilt.doc.themeTokens.themePresetId, 'dark-tech');
  assert.equal(aiBuilt.catalog.length, 2);
  assert.equal(aiBuilt.doc.hero.heroImageUrl, '/assets/stock/tech-headphones.jpg');
});

test('Offline/No-Key AI Designer fallbacks upgrade copy, cycle palettes, and generate valid loop-guarded plugin', () => {
  const base = createInitialStoreDocument();
  const upgraded = applyAiCopyUpgradeFallback(base, 'ru');
  assert.notEqual(upgraded.hero.headline, base.hero.headline);
  assert.ok(Object.values(upgraded.cards).every((c) => c.showSaleBadge));

  const harmonized = applyAiPaletteHarmonizeFallback(base);
  assert.notEqual(harmonized.themeTokens.themePresetId, base.themeTokens.themePresetId);

  const blockPlugin = generateStyleMatchedFallbackPlugin(harmonized, 'en');
  const sec = validatePluginCodeSecurity(blockPlugin.sourceCode);
  assert.equal(sec.valid, true);
  const compiled = compilePluginForSandbox(blockPlugin.sourceCode, 'StyleBlock.tsx');
  assert.equal(compiled.error, null);
  assert.ok(compiled.compiledCode);
});

test('STOCK_MEDIA_LIBRARY uses local bundled studio paths only', () => {
  assert.ok(STOCK_MEDIA_LIBRARY.length >= 5);
  for (const item of STOCK_MEDIA_LIBRARY) {
    assert.ok(item.url.startsWith('/assets/'));
    assert.ok(item.tags.length > 0);
  }
  // Sanity reference to PRODUCT_CATALOG import
  assert.ok(PRODUCT_CATALOG.length >= 6);
});
