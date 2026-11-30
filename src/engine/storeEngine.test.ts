import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialStoreDocument, PRODUCT_CATALOG } from './initialData';
import {
  addCardFromSku,
  applyAiRecommendationsToDoc,
  applySmartCardPreset,
  buildOrderWebhookPayload,
  calculateCartSummary,
  classifyConversionTier,
  computeDiscountPercent,
  computeEstimatedStorefrontAtc,
  computeOpportunityScore,
  convertUnitValue,
  createCustomPage,
  createHistory,
  deleteCardNode,
  deleteCustomPage,
  duplicateCardNode,
  estimateMonthlyRevenueLift,
  evaluateAutomationRules,
  exportCatalogToCsv,
  formatUnitValue,
  generateReactStorefrontCode,
  generateStandaloneHtmlBundle,
  getBreadcrumbPath,
  getCrossSellSuggestions,
  insertSectionAt,
  migrateStoreDocument,
  moveCardNode,
  movePageSection,
  parseCatalogCsv,
  pushHistory,
  redoHistory,
  reorderCardToIndex,
  reorderPageSection,
  resolveBindingValue,
  resolveCardDisplayFields,
  resolveCardEffectiveStyles,
  resolveCardRenderState,
  extractCardStyleSnapshot,
  applyCardStyleSnapshot,
  resolveGridCards,
  resolveGridForBreakpoint,
  resolveHeroForBreakpoint,
  setPageOrderForPage,
  toggleNodeLock,
  toggleNodeVisibility,
  undoHistory,
  updateGridGap,
} from './storeEngine';
import { createDefaultFreeformSection } from './freeformEngine';
import { eventLogger, filterLogEntries } from './eventLogger';

test('hierarchy has unique Product Catalog and separates global vs page nodes', () => {
  const doc = createInitialStoreDocument();
  const catalogNodes = Object.values(doc.nodes).filter((n) => n.kind === 'catalog');
  assert.equal(catalogNodes.length, 1);
  assert.equal(doc.globalOrder.length, 4);
  assert.equal(doc.nodes['global-header'].scope, 'global');
  assert.equal(doc.nodes['page-grid'].scope, 'page');
});

test('getBreadcrumbPath resolves full hierarchy chain for a product card', () => {
  const doc = createInitialStoreDocument();
  const crumbs = getBreadcrumbPath(doc, 'card-3');
  assert.deepEqual(
    crumbs.map((c) => c.id),
    ['page-catalog', 'page-grid', 'card-3'],
  );
});

test('duplicate, move, reorder DnD, insert at index, and delete card node keep grid order consistent', () => {
  const doc = createInitialStoreDocument();
  const { doc: afterDup, newCardId } = duplicateCardNode(doc, 'card-1');
  assert.equal(afterDup.nodes['page-grid'].childrenIds[1], newCardId);
  assert.equal(afterDup.nodes['page-grid'].childrenIds.length, 9);

  const afterMove = moveCardNode(afterDup, newCardId, 'prev');
  assert.equal(afterMove.nodes['page-grid'].childrenIds[0], newCardId);

  const afterTop = moveCardNode(afterMove, 'card-4', 'top');
  assert.equal(afterTop.nodes['page-grid'].childrenIds[0], 'card-4');

  const afterReorder = reorderCardToIndex(afterTop, 'card-4', 'card-2');
  assert.ok(afterReorder.nodes['page-grid'].childrenIds.indexOf('card-4') > 0);

  const { doc: afterInsert, newCardId: insertedId } = addCardFromSku(
    afterReorder,
    PRODUCT_CATALOG[0],
    'editorial',
    2,
  );
  assert.equal(afterInsert.nodes['page-grid'].childrenIds[2], insertedId);
  assert.equal(afterInsert.cards[insertedId].preset, 'editorial');

  const { doc: afterDel, nextSelectedId } = deleteCardNode(afterInsert, newCardId);
  assert.equal(afterDel.cards[newCardId], undefined);
  assert.ok(nextSelectedId);
});

test('visibility and lock toggles mutate only target node immutably', () => {
  const doc = createInitialStoreDocument();
  const hidden = toggleNodeVisibility(doc, 'page-hero');
  assert.equal(doc.nodes['page-hero'].visible, true);
  assert.equal(hidden.nodes['page-hero'].visible, false);

  const locked = toggleNodeLock(hidden, 'page-hero');
  assert.equal(locked.nodes['page-hero'].locked, true);
});

test('breakpoint overrides resolve grid and hero properties cleanly', () => {
  const doc = createInitialStoreDocument();
  const desktopGrid = resolveGridForBreakpoint(doc.grid, 'desktop');
  assert.equal(desktopGrid.columns, 4);
  assert.equal(desktopGrid.hasOverride, false);

  const mobileGrid = resolveGridForBreakpoint(doc.grid, 'mobile');
  assert.equal(mobileGrid.columns, 1);
  assert.equal(mobileGrid.hasOverride, true);

  const updatedMobileGrid = updateGridGap(doc.grid, 'row', 28, 'mobile');
  assert.equal(resolveGridForBreakpoint(updatedMobileGrid, 'mobile').rowGap, 28);
  assert.equal(resolveGridForBreakpoint(updatedMobileGrid, 'desktop').rowGap, 20);

  const mobileHero = resolveHeroForBreakpoint(doc.hero, 'mobile');
  assert.equal(mobileHero.headlineSize, 20);
  assert.equal(mobileHero.hasOverride, true);
});

test('unit formatting and conversion handle px, rem, and % cleanly', () => {
  assert.equal(formatUnitValue({ value: 8, unit: 'px' }), '8px');
  const rem = convertUnitValue({ value: 16, unit: 'px' }, 'rem');
  assert.deepEqual(rem, { value: 1, unit: 'rem' });
  const backPx = convertUnitValue(rem, 'px');
  assert.deepEqual(backPx, { value: 16, unit: 'px' });
});

test('Smart Card presets, extended bindings, conditional rules, and theme tokens resolve accurately', () => {
  const doc = createInitialStoreDocument();
  const quick = applySmartCardPreset(doc.cards['card-1'], 'quick-order');
  assert.equal(quick.preset, 'quick-order');
  assert.equal(quick.buttonLabel, 'Quick Add');

  const editorial = applySmartCardPreset(quick, 'editorial');
  assert.equal(editorial.preset, 'editorial');
  assert.equal(editorial.buttonLabel, 'Shop Piece');

  assert.equal(computeDiscountPercent(128, 155), 17);
  assert.equal(resolveBindingValue(PRODUCT_CATALOG[0], 'product.discountPercent'), '17% Off');
  assert.equal(resolveBindingValue(PRODUCT_CATALOG[0], 'product.sizesCount'), '5 sizes');
  assert.equal(resolveBindingValue(PRODUCT_CATALOG[2], 'product.stock'), 'Only 7 left');
  assert.equal(resolveBindingValue(PRODUCT_CATALOG[7], 'product.stock'), 'Sold Out');

  // Out of stock SKU disables button and switches label to Sold Out
  const soldOutState = resolveCardRenderState(doc.cards['card-8'], PRODUCT_CATALOG[7]);
  assert.equal(soldOutState.isSoldOut, true);
  assert.equal(soldOutState.effectiveButtonLabel, 'Sold Out');

  // Conditional rule: hideBadgeWhenNoDiscount hides badge when no compareAtPrice discount
  const noDiscountCard = {
    ...doc.cards['card-4'],
    conditionalRules: { ...doc.cards['card-4'].conditionalRules, hideBadgeWhenNoDiscount: true },
  };
  const noDiscountState = resolveCardRenderState(noDiscountCard, PRODUCT_CATALOG[3]);
  assert.equal(noDiscountState.effectiveBadge, '');

  // Global theme tokens override normal buttonBg when useGlobalTokens is true
  doc.themeTokens.primaryAction = '#DC2626';
  const effectiveTokenStyle = resolveCardEffectiveStyles(doc, doc.cards['card-1'], 'normal');
  assert.equal(effectiveTokenStyle.stateStyle.buttonBg, '#DC2626');
});

test('undo and redo history stack restores prior document states', () => {
  const initial = createInitialStoreDocument();
  let history = createHistory(initial);
  const edited = toggleNodeVisibility(initial, 'page-hero');
  history = pushHistory(history, edited);
  assert.equal(history.present.nodes['page-hero'].visible, false);

  history = undoHistory(history);
  assert.equal(history.present.nodes['page-hero'].visible, true);

  history = redoHistory(history);
  assert.equal(history.present.nodes['page-hero'].visible, false);
});

test('cart summary with promo code, cross-sell suggestions, heatmap opportunity score, CSV import, and code export work end-to-end', () => {
  const summary = calculateCartSummary(
    [
      { skuId: 'sku-01', size: '42', quantity: 1 },
      { skuId: 'sku-02', size: 'L', quantity: 1 },
    ],
    250,
    PRODUCT_CATALOG,
    'KINETIC15',
  );
  assert.equal(summary.itemCount, 2);
  assert.equal(summary.subtotal, 212);
  assert.equal(summary.discountAmount, 31.8);
  assert.equal(summary.finalTotal, 180.2);
  assert.ok(summary.appliedPromoLabel?.includes('KINETIC15'));

  const crossSells = getCrossSellSuggestions([{ skuId: 'sku-03', size: '42', quantity: 1 }]);
  assert.equal(crossSells.length, 2);
  assert.ok(crossSells.every((s) => s.id !== 'sku-03' && s.stock > 0));

  assert.equal(classifyConversionTier(19.6), 'high');
  const highOpp = computeOpportunityScore(2890, 6.1);
  const lowOpp = computeOpportunityScore(3820, 19.6);
  assert.ok(highOpp > lowOpp);

  const imported = parseCatalogCsv(
    'sku,title,category,price,compareAtPrice,stock\nSNK-PRO-01,Velocity Runner,Sneakers,150,180,12\nHDY-PRO-02,Core Zip Hoodie,Hoodies,95,,0',
  );
  assert.equal(imported.length, 2);
  assert.equal(imported[0].title, 'Velocity Runner');
  assert.equal(imported[0].badge, '17% Off');
  assert.equal(imported[1].stock, 0);

  const doc = createInitialStoreDocument();
  const reactCode = generateReactStorefrontCode(doc, PRODUCT_CATALOG);
  assert.ok(reactCode.includes('export function KINETICStorefront'));
  assert.ok(reactCode.includes('application/ld+json'));
  assert.ok(reactCode.includes('dispatchOrderWebhook'));

  const htmlCode = generateStandaloneHtmlBundle(doc, PRODUCT_CATALOG);
  assert.ok(htmlCode.includes('<!doctype html>'));
  assert.ok(htmlCode.includes('https://schema.org'));
  assert.ok(htmlCode.includes('submitOrderWebhook'));
});

test('dynamic collection mode resolves pinned cards first, filters, sorts, and applies FOMO + Best Seller rules', () => {
  const doc = createInitialStoreDocument();
  doc.grid.sourceMode = 'dynamic';
  doc.grid.dynamicRules = {
    categoryFilter: 'Hoodies',
    sortBy: 'conversion',
    hideOutOfStock: true,
    limit: 4,
    pinnedCardIds: ['card-1'], // Sneaker pinned to stay first even with categoryFilter Hoodies
  };
  doc.grid.conditionalRules = {
    autoQuickOrderLowStock: true,
    autoBestSellerBadge: true,
  };

  const resolved = resolveGridCards(doc, PRODUCT_CATALOG);
  assert.equal(resolved[0].cardId, 'card-1');
  assert.equal(resolved[0].isPinned, true);
  // sku-08 (stock 0) should be excluded; remaining must be Hoodies sorted descending by addToCartRate
  assert.ok(resolved.every((r) => r.sku.stock > 0));
  const nonPinned = resolved.slice(1);
  assert.ok(nonPinned.every((r) => r.sku.category === 'Hoodies'));
  assert.ok(nonPinned[0].sku.analytics.addToCartRate >= nonPinned[1].sku.analytics.addToCartRate);

  // Heavyweight Fleece Hoodie (sku-02) has stock=9 (<10) and ATC=15.2 (>=15)
  const fleece = resolved.find((r) => r.sku.id === 'sku-02');
  assert.ok(fleece);
  assert.equal(fleece?.card.preset, 'quick-order');
  assert.equal(fleece?.appliedAutoFomo, true);
  assert.equal(fleece?.appliedAutoBestSeller, true);
});

test('estimated storefront ATC% reflects quick-order and badge uplift and AI recommendations swap weak SKUs', () => {
  const doc = createInitialStoreDocument();
  const baseAtc = computeEstimatedStorefrontAtc(doc, PRODUCT_CATALOG);

  const optimized = applyAiRecommendationsToDoc(
    doc,
    {
      summary: 'Boosted top hero and swapped weak SKU.',
      heroSuggestion: {
        headline: 'New High-Margin Capsule',
        subtitle: 'Limited stock drop',
        ctaLabel: 'Shop Now',
      },
      cardRecommendations: [
        {
          cardId: 'card-6',
          skuTitle: 'Ash Heather Studio Hoodie',
          recommendedPreset: 'quick-order',
          enableBadge: true,
          moveToTop: true,
          replacementSkuId: 'sku-03',
          replacementSkuTitle: 'Court High Cobalt',
          reason: 'Replace 5.4% ATC hoodie with 19.6% ATC flagship sneaker.',
        },
      ],
    },
    PRODUCT_CATALOG,
  );

  assert.equal(optimized.hero.headline, 'New High-Margin Capsule');
  assert.equal(optimized.cards['card-6'].skuId, 'sku-03');
  assert.equal(optimized.cards['card-6'].preset, 'quick-order');
  assert.equal(optimized.nodes['page-grid'].childrenIds[0], 'card-6');
  const nextAtc = computeEstimatedStorefrontAtc(optimized, PRODUCT_CATALOG);
  assert.ok(nextAtc > baseAtc);

  // Legacy v3 migration fills dynamicRules, pdp, checkout, webhooks
  const legacy = structuredClone(doc) as unknown as Record<string, unknown>;
  delete legacy.pdp;
  delete legacy.checkout;
  delete legacy.webhooks;
  const migrated = migrateStoreDocument(legacy as Partial<typeof doc>);
  assert.ok(migrated.pdp.ctaLabel);
  assert.ok(migrated.checkout.ctaLabel);
  assert.equal(migrated.webhooks.target, 'telegram');
});

test('reorderPageSection, movePageSection, and insertSectionAt mutate pageOrder cleanly and immutably', () => {
  const doc = createInitialStoreDocument();
  assert.deepEqual(doc.pageOrder, [
    'page-hero',
    'page-trust-badges',
    'page-featured-collection',
    'page-catalog',
  ]);

  const reordered = reorderPageSection(doc, 'page-catalog', 'page-hero');
  assert.deepEqual(reordered.pageOrder, [
    'page-catalog',
    'page-hero',
    'page-trust-badges',
    'page-featured-collection',
  ]);
  // Original untouched
  assert.equal(doc.pageOrder[0], 'page-hero');

  const movedDown = movePageSection(reordered, 'page-catalog', 'down');
  assert.equal(movedDown.pageOrder[1], 'page-catalog');

  // When hidden sections sit between page-hero and page-catalog, moving page-hero down jumps past them
  const heroMovedPastHidden = movePageSection(doc, 'page-hero', 'down');
  assert.equal(
    heroMovedPastHidden.pageOrder.indexOf('page-hero') >
      heroMovedPastHidden.pageOrder.indexOf('page-catalog'),
    true,
  );

  const inserted = insertSectionAt(doc, 'page-trust-badges', 0);
  assert.equal(inserted.nodes['page-trust-badges'].visible, true);
  assert.equal(inserted.pageOrder[0], 'page-trust-badges');

  const tickerInserted = insertSectionAt(doc, 'global-promo-ticker', 0);
  assert.equal(tickerInserted.nodes['global-promo-ticker'].visible, true);
});

test('calculateCartSummary includes variant priceDelta and estimateMonthlyRevenueLift computes positive lift', () => {
  // sku-01 base $128 + v-ar-blue priceDelta +$10 = $138 * 2 = $276
  const summary = calculateCartSummary(
    [{ skuId: 'sku-01', variantId: 'v-ar-blue', size: '42', quantity: 2 }],
    300,
    PRODUCT_CATALOG,
  );
  assert.equal(summary.subtotal, 276);
  assert.equal(summary.finalTotal, 276);
  assert.equal(summary.remainingForFreeShipping, 24);

  const baseDoc = createInitialStoreDocument();
  const optimizedDoc = applyAiRecommendationsToDoc(
    baseDoc,
    {
      summary: 'Boost conversion',
      heroSuggestion: {
        headline: 'High Velocity Drop',
        subtitle: 'Limited release',
        ctaLabel: 'Shop Now',
      },
      cardRecommendations: [
        {
          cardId: 'card-6',
          skuTitle: 'Ash Heather Studio Hoodie',
          recommendedPreset: 'quick-order',
          enableBadge: true,
          moveToTop: true,
          replacementSkuId: 'sku-03',
          replacementSkuTitle: 'Court High Cobalt',
          reason: 'Higher ATC SKU',
        },
      ],
    },
    PRODUCT_CATALOG,
  );

  const lift = estimateMonthlyRevenueLift(baseDoc, optimizedDoc, PRODUCT_CATALOG);
  assert.ok(lift.currentMonthlyRevenueUsd > 0);
  assert.ok(lift.projectedMonthlyRevenueUsd > lift.currentMonthlyRevenueUsd);
  assert.ok(lift.estimatedMonthlyLiftUsd > 0);
  assert.ok(lift.atcDeltaPct > 0);
});

test('upgraded code exports follow pageOrder, embed SVG artwork, sizes/variants, and webhook variantName', () => {
  const doc = createInitialStoreDocument();
  doc.nodes['global-promo-ticker'].visible = true;
  doc.nodes['page-trust-badges'].visible = true;
  const reordered = reorderPageSection(doc, 'page-trust-badges', 'page-hero');

  const reactCode = generateReactStorefrontCode(reordered, PRODUCT_CATALOG);
  assert.ok(reactCode.includes('PAGE_ORDER'));
  assert.ok(reactCode.indexOf('page-trust-badges') < reactCode.indexOf('page-hero'));
  assert.ok(reactCode.includes('<svg viewBox='));
  assert.ok(reactCode.includes('variantName'));
  assert.ok(reactCode.includes('BagLineItem'));

  const htmlBundle = generateStandaloneHtmlBundle(reordered, PRODUCT_CATALOG);
  assert.ok(htmlBundle.includes('promo-ticker'));
  assert.ok(htmlBundle.includes('trust-badges'));
  assert.ok(htmlBundle.indexOf('class="trust-badges"') < htmlBundle.indexOf('class="hero"'));
  assert.ok(htmlBundle.includes('<svg viewBox='));
  assert.ok(htmlBundle.includes('selectVariant('));
  assert.ok(htmlBundle.includes('selectSize('));
  assert.ok(htmlBundle.includes('variantName'));
});

test('evaluateAutomationRules triggers promo ticker, card preset switch, free shipping, and section highlight cleanly', () => {
  const baseDoc = createInitialStoreDocument();
  baseDoc.nodes['global-promo-ticker'].visible = false;
  baseDoc.automationRules = [
    {
      id: 'r-cart',
      name: 'VIP Ticker',
      enabled: true,
      trigger: 'onCartTotalChanged',
      operator: 'gt',
      thresholdValue: '150',
      action: 'showPromoTicker',
      actionPayload: 'VIP GIFT UNLOCKED',
    },
    {
      id: 'r-stock',
      name: 'Low Stock Quick Buy',
      enabled: true,
      trigger: 'onProductStockLow',
      operator: 'lt',
      thresholdValue: '10',
      action: 'switchCardPreset',
      actionPayload: 'quick-order',
    },
    {
      id: 'r-promo',
      name: 'Promo Free Ship',
      enabled: true,
      trigger: 'onPromoApplied',
      operator: 'eq',
      thresholdValue: 'KINETIC15',
      action: 'applyFreeShipping',
      actionPayload: '',
    },
    {
      id: 'r-load',
      name: 'Highlight Hero',
      enabled: true,
      trigger: 'onPageLoad',
      operator: 'eq',
      thresholdValue: 'always',
      action: 'highlightSection',
      actionPayload: 'page-hero',
    },
  ];

  const evalRes = evaluateAutomationRules(baseDoc, {
    cartTotal: 190,
    cartItemCount: 1,
    appliedPromo: 'KINETIC15',
    catalog: PRODUCT_CATALOG,
  });

  assert.deepEqual(evalRes.triggeredRuleIds, ['r-cart', 'r-stock', 'r-promo', 'r-load']);
  assert.equal(evalRes.effectiveDoc.nodes['global-promo-ticker'].visible, true);
  assert.equal(evalRes.effectiveDoc.promoTicker.text, 'VIP GIFT UNLOCKED');
  assert.equal(
    evalRes.effectiveDoc.nodes['global-promo-ticker'].pluginProps?.text,
    'VIP GIFT UNLOCKED',
  );
  // card-2 and card-3 point to sku-02 (stock 9) and sku-03 (stock 7) -> switched to quick-order
  assert.equal(evalRes.effectiveDoc.cards['card-2'].preset, 'quick-order');
  assert.equal(evalRes.effectiveDoc.cards['card-3'].preset, 'quick-order');
  assert.equal(evalRes.effectiveDoc.cartDrawer.freeShippingThreshold, 0);
  assert.deepEqual(evalRes.highlightedSectionIds, ['page-hero']);
  // Original doc remains untouched
  assert.equal(baseDoc.nodes['global-promo-ticker'].visible, false);
});

test('exportCatalogToCsv and buildOrderWebhookPayload serialize catalog and webhook payloads accurately', () => {
  const csv = exportCatalogToCsv(PRODUCT_CATALOG);
  const parsedBack = parseCatalogCsv(csv);
  assert.equal(parsedBack.length, PRODUCT_CATALOG.length);
  assert.equal(parsedBack[0].sku, PRODUCT_CATALOG[0].sku);
  assert.equal(parsedBack[0].price, PRODUCT_CATALOG[0].price);

  const doc = createInitialStoreDocument();
  doc.webhooks.target = 'telegram';
  const tgPayload = buildOrderWebhookPayload(
    doc,
    [{ skuId: 'sku-03', variantId: 'v-dk-blue', size: '42', quantity: 1 }],
    PRODUCT_CATALOG,
    185,
    '#ORD-9001',
    { fullName: 'Alex Kim', email: 'alex@kinetic.studio' },
    'KINETIC15',
  ) as Record<string, unknown>;
  assert.equal(tgPayload.provider, 'telegram');
  assert.equal(tgPayload.orderId, '#ORD-9001');
  assert.equal(tgPayload.promoCode, 'KINETIC15');
  assert.ok(typeof tgPayload.text === 'string' && tgPayload.text.includes('#ORD-9001'));
});

test('EventLogger records, filters, and clears log entries cleanly', () => {
  eventLogger.clear();
  eventLogger.info('PreviewCart', 'Added Court High Cobalt', { skuId: 'sku-03' });
  eventLogger.warn('PreviewPromo', 'Unknown promo code');
  eventLogger.error('PluginSandbox', 'SyntaxError in JSX');
  eventLogger.webhook('Webhook:telegram', 'Dispatched order #ORD-9001', { total: 185 });

  const entries = eventLogger.getEntries();
  assert.equal(entries.length, 4);
  assert.equal(entries[3].level, 'webhook');
  assert.equal(filterLogEntries(entries, 'error', '').length, 1);
  assert.equal(filterLogEntries(entries, 'all', 'ORD-9001').length, 1);

  eventLogger.clear();
  assert.equal(eventLogger.getEntries().length, 0);
});

test('resolveCardDisplayFields, Copy/Paste card style, and OG/theme/motion exports work cleanly', () => {
  const doc = createInitialStoreDocument();
  doc.ogTitle = 'Nordic Studio Custom OG';
  doc.ogDescription = 'Warm architectural homeware';
  doc.themeTokens.canvasBg = '#09090B';
  doc.themeTokens.surface = '#141417';
  doc.themeTokens.textPrimary = '#F4F4F5';
  doc.themeTokens.motionPreset = 'editorial';

  doc.cards['card-1'].titleOverride = 'Custom Inline Sneaker Title';
  doc.cards['card-1'].priceOverride = 199;
  doc.cards['card-1'].preset = 'editorial';
  doc.cards['card-1'].cardPadding = 22;

  const display = resolveCardDisplayFields(doc.cards['card-1'], PRODUCT_CATALOG[0]);
  assert.equal(display.title, 'Custom Inline Sneaker Title');
  assert.equal(display.price, 199);

  // Copy style from card-1 to card-2 preserves card-2's skuId
  const snap = extractCardStyleSnapshot(doc.cards['card-1']);
  const styledCard2 = applyCardStyleSnapshot(doc.cards['card-2'], snap);
  assert.equal(styledCard2.preset, 'editorial');
  assert.equal(styledCard2.cardPadding, 22);
  assert.equal(styledCard2.skuId, doc.cards['card-2'].skuId);

  const html = generateStandaloneHtmlBundle(doc, PRODUCT_CATALOG);
  assert.ok(html.includes('property="og:title" content="Nordic Studio Custom OG"'));
  assert.ok(html.includes('background: #09090B'));
  assert.ok(html.includes('motionFadeUp'));
  assert.ok(html.includes('Custom Inline Sneaker Title'));

  const reactCode = generateReactStorefrontCode(doc, PRODUCT_CATALOG);
  assert.ok(reactCode.includes('#09090B'));
  assert.ok(reactCode.includes('Custom Inline Sneaker Title'));
});

test('custom multi-page creation, deletion, and freeform-section + Typograf export work end-to-end', () => {
  const doc = createInitialStoreDocument();
  const { doc: withPage, pageId } = createCustomPage(doc, 'About Us', 'about');
  assert.ok(withPage.pages?.[pageId]);
  assert.equal(withPage.pages?.[pageId].slug, 'about');
  assert.equal(withPage.pages?.[pageId].pageOrder.length, 1);

  const pageHtml = generateStandaloneHtmlBundle(withPage, PRODUCT_CATALOG, {}, pageId);
  assert.ok(pageHtml.includes('About Us'));

  const { doc: afterDel, fallbackPageId } = deleteCustomPage(withPage, pageId);
  assert.equal(afterDel.pages?.[pageId], undefined);
  assert.equal(fallbackPageId, 'home');

  // Add a freeform section and verify React + HTML exports
  const ffSection = createDefaultFreeformSection('ff-test');
  const nextDoc = setPageOrderForPage(
    {
      ...doc,
      nodes: {
        ...doc.nodes,
        'ff-test': {
          id: 'ff-test',
          name: 'Zero Block',
          kind: 'freeform-section',
          scope: 'page',
          visible: true,
          locked: false,
          parentId: null,
          childrenIds: [],
        },
      },
      freeformSections: { 'ff-test': ffSection },
      hero: {
        ...doc.hero,
        headline: 'Коллекция в наличии и без границ',
      },
    },
    'home',
    ['ff-test', ...doc.pageOrder],
  );

  const reactWithFf = generateReactStorefrontCode(nextDoc, PRODUCT_CATALOG);
  assert.ok(reactWithFf.includes('FREEFORM_SECTIONS'));
  assert.ok(reactWithFf.includes('в\u00A0наличии'));

  const htmlWithFf = generateStandaloneHtmlBundle(nextDoc, PRODUCT_CATALOG);
  assert.ok(htmlWithFf.includes('data-freeform-id="ff-test"'));
  assert.ok(htmlWithFf.includes('applyFreeformAutoScale'));
  assert.ok(htmlWithFf.includes('в\u00A0наличии'));
});




