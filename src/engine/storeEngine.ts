import {
  AiMerchandisingAuditResult,
  Breakpoint,
  CardBindingField,
  CardConfig,
  CardStateStyle,
  CartItem,
  CssUnit,
  GridConfig,
  HeroConfig,
  HistoryState,
  InteractionState,
  ProductSku,
  SmartCardPreset,
  StoreDocument,
  StoreNode,
  UnitValue,
} from './types';
import {
  createInitialStoreDocument,
  makeDefaultCard,
  PRODUCT_CATALOG,
  PROMO_CODES,
} from './initialData';

export function migrateStoreDocument(raw: Partial<StoreDocument> | null | undefined): StoreDocument {
  const base = createInitialStoreDocument();
  if (!raw || !raw.nodes || !raw.cards || !raw.grid || !raw.themeTokens) {
    return base;
  }
  const mergedNodes: StoreDocument['nodes'] = {
    ...raw.nodes,
    'pdp-template': raw.nodes['pdp-template'] ?? base.nodes['pdp-template'],
    'checkout-template': raw.nodes['checkout-template'] ?? base.nodes['checkout-template'],
  };
  return {
    ...base,
    ...raw,
    nodes: mergedNodes,
    promoTicker: { ...base.promoTicker, ...(raw.promoTicker ?? {}) },
    header: { ...base.header, ...(raw.header ?? {}) },
    hero: { ...base.hero, ...(raw.hero ?? {}) },
    trustBadges: { ...base.trustBadges, ...(raw.trustBadges ?? {}) },
    featuredCollection: { ...base.featuredCollection, ...(raw.featuredCollection ?? {}) },
    filters: { ...base.filters, ...(raw.filters ?? {}) },
    grid: {
      ...base.grid,
      ...(raw.grid ?? {}),
      dynamicRules: {
        ...base.grid.dynamicRules,
        ...(raw.grid?.dynamicRules ?? {}),
      },
      conditionalRules: {
        ...base.grid.conditionalRules,
        ...(raw.grid?.conditionalRules ?? {}),
      },
    },
    cartDrawer: { ...base.cartDrawer, ...(raw.cartDrawer ?? {}) },
    footer: { ...base.footer, ...(raw.footer ?? {}) },
    pdp: { ...base.pdp, ...(raw.pdp ?? {}) },
    checkout: { ...base.checkout, ...(raw.checkout ?? {}) },
    webhooks: { ...base.webhooks, ...(raw.webhooks ?? {}) },
  };
}

export function cloneDoc(doc: StoreDocument): StoreDocument {
  return structuredClone(doc);
}

export function createHistory(initial: StoreDocument): HistoryState {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

export function pushHistory(history: HistoryState, next: StoreDocument): HistoryState {
  return {
    past: [...history.past.slice(-29), history.present],
    present: next,
    future: [],
  };
}

export function undoHistory(history: HistoryState): HistoryState {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoHistory(history: HistoryState): HistoryState {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}

export function getBreadcrumbPath(doc: StoreDocument, nodeId: string): StoreNode[] {
  const path: StoreNode[] = [];
  let current: StoreNode | undefined = doc.nodes[nodeId];
  const visited = new Set<string>();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    path.unshift(current);
    current = current.parentId ? doc.nodes[current.parentId] : undefined;
  }
  return path;
}

export function toggleNodeVisibility(doc: StoreDocument, nodeId: string): StoreDocument {
  const node = doc.nodes[nodeId];
  if (!node) return doc;
  const next = cloneDoc(doc);
  next.nodes[nodeId].visible = !next.nodes[nodeId].visible;
  return next;
}

export function toggleNodeLock(doc: StoreDocument, nodeId: string): StoreDocument {
  const node = doc.nodes[nodeId];
  if (!node) return doc;
  const next = cloneDoc(doc);
  next.nodes[nodeId].locked = !next.nodes[nodeId].locked;
  return next;
}

export function duplicateCardNode(
  doc: StoreDocument,
  cardId: string,
): { doc: StoreDocument; newCardId: string } {
  const node = doc.nodes[cardId];
  const card = doc.cards[cardId];
  if (!node || !card || node.kind !== 'card') {
    return { doc, newCardId: cardId };
  }
  const next = cloneDoc(doc);
  const newCardId = `card-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
  const clonedCard: CardConfig = structuredClone(card);
  clonedCard.id = newCardId;
  next.cards[newCardId] = clonedCard;

  const newNode: StoreNode = {
    ...structuredClone(node),
    id: newCardId,
    name: `${node.name} Copy`,
    locked: false,
  };
  next.nodes[newCardId] = newNode;

  const gridNode = next.nodes['page-grid'];
  if (gridNode) {
    const idx = gridNode.childrenIds.indexOf(cardId);
    const insertAt = idx >= 0 ? idx + 1 : gridNode.childrenIds.length;
    gridNode.childrenIds.splice(insertAt, 0, newCardId);
  }
  return { doc: next, newCardId };
}

export function addCardFromSku(
  doc: StoreDocument,
  sku: ProductSku,
  preset: SmartCardPreset = 'marketplace',
  insertIndex?: number,
): { doc: StoreDocument; newCardId: string } {
  const next = cloneDoc(doc);
  const templateCard = Object.values(next.cards)[0];
  const newCardId = `card-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
  const newCard: CardConfig = templateCard
    ? {
        ...structuredClone(templateCard),
        id: newCardId,
        skuId: sku.id,
        preset,
        buttonLabel:
          preset === 'quick-order'
            ? 'Quick Add'
            : preset === 'editorial'
              ? 'Shop Piece'
              : preset === 'minimal'
                ? 'View'
                : 'Add to Cart',
      }
    : makeDefaultCard(newCardId, sku.id, preset);

  next.cards[newCardId] = newCard;
  next.nodes[newCardId] = {
    id: newCardId,
    name: sku.title,
    kind: 'card',
    scope: 'page',
    visible: true,
    locked: false,
    parentId: 'page-grid',
    childrenIds: [],
  };
  if (next.nodes['page-grid']) {
    const arr = next.nodes['page-grid'].childrenIds;
    if (typeof insertIndex === 'number' && insertIndex >= 0 && insertIndex <= arr.length) {
      arr.splice(insertIndex, 0, newCardId);
    } else {
      arr.push(newCardId);
    }
  }
  return { doc: next, newCardId };
}

export function moveCardNode(
  doc: StoreDocument,
  cardId: string,
  direction: 'prev' | 'next' | 'top',
): StoreDocument {
  const gridNode = doc.nodes['page-grid'];
  if (!gridNode) return doc;
  const idx = gridNode.childrenIds.indexOf(cardId);
  if (idx === -1) return doc;

  const targetIdx =
    direction === 'top' ? 0 : direction === 'prev' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= gridNode.childrenIds.length || targetIdx === idx) {
    return doc;
  }

  const next = cloneDoc(doc);
  const children = next.nodes['page-grid'].childrenIds;
  const [removed] = children.splice(idx, 1);
  children.splice(targetIdx, 0, removed);
  return next;
}

export function reorderCardToIndex(
  doc: StoreDocument,
  cardId: string,
  targetCardId: string,
): StoreDocument {
  if (cardId === targetCardId) return doc;
  const gridNode = doc.nodes['page-grid'];
  if (!gridNode) return doc;
  const fromIdx = gridNode.childrenIds.indexOf(cardId);
  const toIdx = gridNode.childrenIds.indexOf(targetCardId);
  if (fromIdx === -1 || toIdx === -1) return doc;

  const next = cloneDoc(doc);
  const children = next.nodes['page-grid'].childrenIds;
  const [removed] = children.splice(fromIdx, 1);
  children.splice(toIdx, 0, removed);
  return next;
}

export function deleteCardNode(
  doc: StoreDocument,
  cardId: string,
): { doc: StoreDocument; nextSelectedId: string } {
  const gridNode = doc.nodes['page-grid'];
  if (!gridNode || gridNode.childrenIds.length <= 1) {
    return { doc, nextSelectedId: cardId };
  }
  const idx = gridNode.childrenIds.indexOf(cardId);
  if (idx === -1) return { doc, nextSelectedId: cardId };

  const next = cloneDoc(doc);
  next.nodes['page-grid'].childrenIds = next.nodes['page-grid'].childrenIds.filter(
    (id) => id !== cardId,
  );
  delete next.nodes[cardId];
  delete next.cards[cardId];

  const remaining = next.nodes['page-grid'].childrenIds;
  const nextSelectedId = remaining[Math.min(idx, remaining.length - 1)] || 'page-grid';
  return { doc: next, nextSelectedId };
}

export function updateGridGap(
  grid: GridConfig,
  axis: 'row' | 'col',
  value: number,
  breakpoint: Breakpoint = 'desktop',
): GridConfig {
  const clamped = Math.max(0, Math.min(64, Math.round(value)));
  if (breakpoint === 'desktop') {
    if (grid.gapLinked) {
      return { ...grid, rowGap: clamped, colGap: clamped };
    }
    return axis === 'row' ? { ...grid, rowGap: clamped } : { ...grid, colGap: clamped };
  }

  const prevBp = grid.breakpoints[breakpoint] ?? {};
  const nextBp = grid.gapLinked
    ? { ...prevBp, rowGap: clamped, colGap: clamped }
    : axis === 'row'
      ? { ...prevBp, rowGap: clamped }
      : { ...prevBp, colGap: clamped };

  return {
    ...grid,
    breakpoints: {
      ...grid.breakpoints,
      [breakpoint]: nextBp,
    },
  };
}

export function resolveGridForBreakpoint(
  grid: GridConfig,
  breakpoint: Breakpoint,
): {
  columns: number | 'auto-fit';
  rowGap: number;
  colGap: number;
  paddingX: number;
  paddingY: number;
  hasOverride: boolean;
} {
  if (breakpoint === 'desktop') {
    return {
      columns: grid.columns,
      rowGap: grid.rowGap,
      colGap: grid.colGap,
      paddingX: grid.paddingX,
      paddingY: grid.paddingY,
      hasOverride: false,
    };
  }
  const ov = grid.breakpoints?.[breakpoint];
  return {
    columns: ov?.columns ?? (breakpoint === 'mobile' ? 1 : Math.min(2, typeof grid.columns === 'number' ? grid.columns : 2)),
    rowGap: ov?.rowGap ?? grid.rowGap,
    colGap: ov?.colGap ?? grid.colGap,
    paddingX: ov?.paddingX ?? grid.paddingX,
    paddingY: ov?.paddingY ?? grid.paddingY,
    hasOverride: Boolean(
      ov &&
        (ov.columns !== undefined ||
          ov.paddingX !== undefined ||
          ov.paddingY !== undefined ||
          ov.rowGap !== undefined ||
          ov.colGap !== undefined),
    ),
  };
}

export function resolveHeroForBreakpoint(
  hero: HeroConfig,
  breakpoint: Breakpoint,
): {
  paddingY: number;
  headlineSize: number;
  hasOverride: boolean;
} {
  if (breakpoint === 'desktop') {
    return {
      paddingY: hero.paddingY,
      headlineSize: hero.headlineSize,
      hasOverride: false,
    };
  }
  const ov = hero.breakpoints?.[breakpoint];
  return {
    paddingY: ov?.paddingY ?? hero.paddingY,
    headlineSize: ov?.headlineSize ?? hero.headlineSize,
    hasOverride: Boolean(ov && (ov.paddingY !== undefined || ov.headlineSize !== undefined)),
  };
}

export function formatUnitValue(uv: UnitValue): string {
  return `${uv.value}${uv.unit}`;
}

export function convertUnitValue(uv: UnitValue, nextUnit: CssUnit): UnitValue {
  if (uv.unit === nextUnit) return uv;
  if (nextUnit === 'rem') {
    const px = uv.unit === 'px' ? uv.value : uv.value * 1.6;
    return { value: Number((px / 16).toFixed(2)), unit: 'rem' };
  }
  if (nextUnit === 'px') {
    const px = uv.unit === 'rem' ? uv.value * 16 : uv.value;
    return { value: Math.round(px), unit: 'px' };
  }
  const pct = uv.unit === 'rem' ? Math.round(uv.value * 25) : Math.min(50, Math.round(uv.value * 2));
  return { value: pct, unit: '%' };
}

export function applySmartCardPreset(
  card: CardConfig,
  preset: SmartCardPreset,
): CardConfig {
  if (preset === 'minimal') {
    return {
      ...card,
      preset,
      showOriginalPrice: false,
      showSaleBadge: false,
      buttonLabel: 'View',
    };
  }
  if (preset === 'quick-order') {
    return {
      ...card,
      preset,
      showOriginalPrice: true,
      showSaleBadge: true,
      buttonLabel: 'Quick Add',
    };
  }
  if (preset === 'editorial') {
    return {
      ...card,
      preset,
      showOriginalPrice: false,
      showSaleBadge: true,
      buttonLabel: 'Shop Piece',
    };
  }
  return {
    ...card,
    preset: 'marketplace',
    showOriginalPrice: true,
    showSaleBadge: true,
    buttonLabel: 'Add to Cart',
  };
}

export function getSkuById(skuId: string, catalog: ProductSku[] = PRODUCT_CATALOG): ProductSku {
  return catalog.find((item) => item.id === skuId) ?? catalog[0];
}

export function computeDiscountPercent(price: number, compareAtPrice?: number): number {
  if (!compareAtPrice || compareAtPrice <= price || compareAtPrice <= 0) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function resolveBindingValue(sku: ProductSku, field: CardBindingField): string {
  const discount = computeDiscountPercent(sku.price, sku.compareAtPrice);
  switch (field) {
    case 'product.title':
      return sku.title;
    case 'product.sku':
      return sku.sku;
    case 'product.price':
      return `$${sku.price.toFixed(2)}`;
    case 'product.compareAtPrice':
      return sku.compareAtPrice ? `$${sku.compareAtPrice.toFixed(2)}` : '—';
    case 'product.badge':
      return sku.badge ?? '';
    case 'product.category':
      return sku.category;
    case 'product.stock':
      if (sku.stock === 0) return 'Sold Out';
      if (sku.stock < 15) return `Only ${sku.stock} left`;
      return `${sku.stock} in stock`;
    case 'product.discountPercent':
      return discount > 0 ? `${discount}% Off` : '';
    case 'product.sizesCount':
      return `${sku.sizes.length} sizes`;
  }
}

export function resolveCardRenderState(
  card: CardConfig,
  sku: ProductSku,
): {
  effectiveBadge: string;
  isSoldOut: boolean;
  effectiveButtonLabel: string;
  lowStockLabel: string | null;
  sizesCountLabel: string | null;
  discountPercent: number;
} {
  const discountPercent = computeDiscountPercent(sku.price, sku.compareAtPrice);
  const isSoldOut = card.conditionalRules.disableWhenOutOfStock && sku.stock === 0;
  const effectiveButtonLabel = isSoldOut ? 'Sold Out' : card.buttonLabel;

  let effectiveBadge = resolveBindingValue(sku, card.bindings.badgeField);
  if (
    card.conditionalRules.hideBadgeWhenNoDiscount &&
    discountPercent === 0
  ) {
    effectiveBadge = '';
  }
  if (!card.showSaleBadge) {
    effectiveBadge = '';
  }

  const lowStockLabel =
    card.conditionalRules.showLowStockIndicator && sku.stock > 0 && sku.stock < 15
      ? `Only ${sku.stock} left`
      : sku.stock === 0
        ? 'Out of stock'
        : null;

  const sizesCountLabel = card.conditionalRules.showSizesCount
    ? `${sku.sizes.length} sizes`
    : null;

  return {
    effectiveBadge,
    isSoldOut,
    effectiveButtonLabel,
    lowStockLabel,
    sizesCountLabel,
    discountPercent,
  };
}

export function resolveCardEffectiveStyles(
  doc: StoreDocument,
  card: CardConfig,
  state: InteractionState,
): {
  stateStyle: CardStateStyle;
  cardRadius: string;
  buttonRadius: string;
} {
  const baseState = card.states[state];
  if (!card.useGlobalTokens) {
    return {
      stateStyle: baseState,
      cardRadius: formatUnitValue(card.cardRadius),
      buttonRadius: formatUnitValue(card.buttonRadius),
    };
  }
  const tokens = doc.themeTokens;
  const stateStyle: CardStateStyle = {
    ...baseState,
    buttonBg: state === 'normal' ? tokens.primaryAction : baseState.buttonBg,
    buttonText: state === 'normal' ? tokens.primaryActionText : baseState.buttonText,
    cardBg: state === 'normal' ? tokens.surface : baseState.cardBg,
    borderColor: state === 'normal' ? tokens.border : baseState.borderColor,
  };
  const cardRadius = `${tokens.radiusScale}px`;
  const buttonRadius = `${Math.max(4, Math.round(tokens.radiusScale * 0.6))}px`;
  return { stateStyle, cardRadius, buttonRadius };
}

export type HeatmapTier = 'high' | 'medium' | 'low';

export function classifyConversionTier(addToCartRate: number): HeatmapTier {
  if (addToCartRate >= 14) return 'high';
  if (addToCartRate >= 9) return 'medium';
  return 'low';
}

export function computeOpportunityScore(views: number, addToCartRate: number): number {
  // High traffic (>1500 views) combined with weak conversion (<12%) = high opportunity score
  const trafficWeight = Math.min(1, views / 3500);
  const conversionGap = Math.max(0, (20 - addToCartRate) / 20);
  return Math.min(99, Math.max(8, Math.round(trafficWeight * conversionGap * 100)));
}

export function calculateCartSummary(
  items: CartItem[],
  freeShippingThreshold: number,
  catalog: ProductSku[] = PRODUCT_CATALOG,
  promoCode?: string,
): {
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  finalTotal: number;
  appliedPromoLabel: string | null;
  remainingForFreeShipping: number;
  freeShippingProgress: number;
} {
  let itemCount = 0;
  let subtotal = 0;
  for (const item of items) {
    const sku = catalog.find((p) => p.id === item.skuId);
    if (!sku) continue;
    const variant = sku.variants?.find((v) => v.id === item.variantId);
    const unitPrice = sku.price + (variant?.priceDelta ?? 0);
    itemCount += item.quantity;
    subtotal += unitPrice * item.quantity;
  }

  let discountAmount = 0;
  let appliedPromoLabel: string | null = null;
  const normalizedCode = promoCode?.trim().toUpperCase();
  if (normalizedCode && PROMO_CODES[normalizedCode] && subtotal > 0) {
    const promo = PROMO_CODES[normalizedCode];
    discountAmount =
      promo.type === 'percent'
        ? Number(((subtotal * promo.value) / 100).toFixed(2))
        : Math.min(subtotal, promo.value);
    appliedPromoLabel = `${normalizedCode} (${promo.label})`;
  }

  const finalTotal = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
  const remainingForFreeShipping = Math.max(0, Number((freeShippingThreshold - finalTotal).toFixed(2)));
  const freeShippingProgress =
    freeShippingThreshold > 0
      ? Math.min(100, Math.round((finalTotal / freeShippingThreshold) * 100))
      : 100;

  return {
    itemCount,
    subtotal,
    discountAmount,
    finalTotal,
    appliedPromoLabel,
    remainingForFreeShipping,
    freeShippingProgress,
  };
}

export function getCrossSellSuggestions(
  items: CartItem[],
  catalog: ProductSku[] = PRODUCT_CATALOG,
): ProductSku[] {
  const inCart = new Set(items.map((i) => i.skuId));
  return catalog
    .filter((p) => !inCart.has(p.id) && p.stock > 0)
    .sort((a, b) => b.analytics.addToCartRate - a.analytics.addToCartRate)
    .slice(0, 2);
}

export function parseCatalogCsv(csvText: string): ProductSku[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const startIdx = lines[0].toLowerCase().includes('title') ? 1 : 0;
  const artworks: ProductSku['artworkId'][] = [
    'sneaker-air-grey',
    'hoodie-sage',
    'sneaker-dunk-blue',
    'hoodie-obsidian',
    'hoodie-slate',
    'sneaker-carbon',
  ];

  const results: ProductSku[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (cols.length < 4) continue;
    const [skuCode, title, rawCategory, rawPrice, rawCompare, rawStock] = cols;
    const price = Number(rawPrice);
    if (!title || Number.isNaN(price) || price <= 0) continue;

    const category: ProductSku['category'] =
      rawCategory.toLowerCase().includes('hoodie') ? 'Hoodies' : 'Sneakers';
    const compareAtPrice =
      rawCompare && !Number.isNaN(Number(rawCompare)) && Number(rawCompare) > price
        ? Number(rawCompare)
        : undefined;
    const stock = rawStock && !Number.isNaN(Number(rawStock)) ? Math.max(0, Number(rawStock)) : 15;
    const id = `sku-csv-${Date.now().toString(36)}-${i}`;

    results.push({
      id,
      sku: skuCode || `IMP-${100 + i}`,
      title,
      category,
      price,
      compareAtPrice,
      badge: compareAtPrice ? `${computeDiscountPercent(price, compareAtPrice)}% Off` : 'Imported',
      sizes: category === 'Sneakers' ? ['40', '41', '42', '43', '44'] : ['S', 'M', 'L', 'XL'],
      artworkId: artworks[i % artworks.length],
      stock,
      analytics: {
        views: 1200 + i * 240,
        addToCartRate: 12.0,
        revenue: Math.round(price * 14),
      },
    });
  }
  return results;
}

export interface ResolvedGridCardItem {
  cardId: string;
  card: CardConfig;
  sku: ProductSku;
  isPinned: boolean;
  isVirtual: boolean;
  appliedAutoFomo: boolean;
  appliedAutoBestSeller: boolean;
}

export function resolveGridCards(
  doc: StoreDocument,
  catalog: ProductSku[] = PRODUCT_CATALOG,
): ResolvedGridCardItem[] {
  const gridIds = doc.nodes['page-grid']?.childrenIds ?? [];
  const rules = doc.grid.dynamicRules ?? {
    categoryFilter: 'all',
    sortBy: 'manual',
    hideOutOfStock: false,
    limit: 8,
    pinnedCardIds: [],
  };
  const cond = doc.grid.conditionalRules ?? {
    autoQuickOrderLowStock: false,
    autoBestSellerBadge: false,
  };

  const applyConditionalCardRules = (
    card: CardConfig,
    sku: ProductSku,
  ): {
    effectiveCard: CardConfig;
    effectiveSku: ProductSku;
    appliedAutoFomo: boolean;
    appliedAutoBestSeller: boolean;
  } => {
    let effectiveCard = card;
    let effectiveSku = sku;
    let appliedAutoFomo = false;
    let appliedAutoBestSeller = false;

    if (cond.autoQuickOrderLowStock && sku.stock > 0 && sku.stock < 10) {
      effectiveCard = {
        ...effectiveCard,
        preset: 'quick-order',
        buttonLabel: effectiveCard.buttonLabel === 'Add to Cart' ? 'Quick Add' : effectiveCard.buttonLabel,
      };
      appliedAutoFomo = true;
    }

    if (cond.autoBestSellerBadge && sku.analytics.addToCartRate >= 15) {
      effectiveCard = {
        ...effectiveCard,
        showSaleBadge: true,
        bindings: { ...effectiveCard.bindings, badgeField: 'product.badge' },
      };
      if (!sku.badge || sku.badge === 'Imported') {
        effectiveSku = { ...sku, badge: 'Best Seller' };
      } else if (!sku.badge.toLowerCase().includes('best')) {
        effectiveSku = { ...sku, badge: `Best Seller · ${sku.badge}` };
      }
      appliedAutoBestSeller = true;
    }

    return { effectiveCard, effectiveSku, appliedAutoFomo, appliedAutoBestSeller };
  };

  const visibleManualItems: ResolvedGridCardItem[] = [];
  const representedSkuIds = new Set<string>();

  for (const cardId of gridIds) {
    const node = doc.nodes[cardId];
    const card = doc.cards[cardId];
    if (!node || !card || !node.visible) continue;
    const rawSku = getSkuById(card.skuId, catalog);
    representedSkuIds.add(rawSku.id);
    const { effectiveCard, effectiveSku, appliedAutoFomo, appliedAutoBestSeller } =
      applyConditionalCardRules(card, rawSku);

    visibleManualItems.push({
      cardId,
      card: effectiveCard,
      sku: effectiveSku,
      isPinned: rules.pinnedCardIds.includes(cardId),
      isVirtual: false,
      appliedAutoFomo,
      appliedAutoBestSeller,
    });
  }

  if (doc.grid.sourceMode !== 'dynamic') {
    return visibleManualItems;
  }

  // Include reserve catalog SKUs (e.g. imported via CSV) as dynamic candidates
  const allCandidates: ResolvedGridCardItem[] = [...visibleManualItems];
  for (const sku of catalog) {
    if (representedSkuIds.has(sku.id)) continue;
    const virtualId = `dyn-${sku.id}`;
    const baseCard = makeDefaultCard(virtualId, sku.id, 'marketplace');
    const { effectiveCard, effectiveSku, appliedAutoFomo, appliedAutoBestSeller } =
      applyConditionalCardRules(baseCard, sku);
    allCandidates.push({
      cardId: virtualId,
      card: effectiveCard,
      sku: effectiveSku,
      isPinned: rules.pinnedCardIds.includes(virtualId),
      isVirtual: true,
      appliedAutoFomo,
      appliedAutoBestSeller,
    });
  }

  const pinnedSet = new Set(rules.pinnedCardIds);
  const pinnedItems = rules.pinnedCardIds
    .map((pid) => allCandidates.find((item) => item.cardId === pid))
    .filter((item): item is ResolvedGridCardItem => Boolean(item))
    .filter((item) => !rules.hideOutOfStock || item.sku.stock > 0);

  const remaining = allCandidates.filter((item) => {
    if (pinnedSet.has(item.cardId)) return false;
    if (rules.categoryFilter !== 'all' && item.sku.category !== rules.categoryFilter) {
      return false;
    }
    if (rules.hideOutOfStock && item.sku.stock === 0) {
      return false;
    }
    return true;
  });

  remaining.sort((a, b) => {
    switch (rules.sortBy) {
      case 'conversion':
        return b.sku.analytics.addToCartRate - a.sku.analytics.addToCartRate;
      case 'revenue':
        return b.sku.analytics.revenue - a.sku.analytics.revenue;
      case 'price-asc':
        return a.sku.price - b.sku.price;
      case 'price-desc':
        return b.sku.price - a.sku.price;
      case 'stock-asc':
        return a.sku.stock - b.sku.stock;
      case 'manual':
      default:
        return 0;
    }
  });

  const limit = Math.max(1, rules.limit || 8);
  return [...pinnedItems, ...remaining].slice(0, limit);
}

export function computeEstimatedStorefrontAtc(
  doc: StoreDocument,
  catalog: ProductSku[] = PRODUCT_CATALOG,
): number {
  const items = resolveGridCards(doc, catalog);
  if (items.length === 0) return 0;

  let total = 0;
  for (const item of items) {
    const renderState = resolveCardRenderState(item.card, item.sku);
    let score = item.sku.analytics.addToCartRate;
    if (item.card.preset === 'quick-order') score += 1.8;
    if (renderState.effectiveBadge) score += 0.9;
    total += score;
  }
  return Number((total / items.length).toFixed(1));
}

export function applyAiRecommendationsToDoc(
  doc: StoreDocument,
  auditResult: AiMerchandisingAuditResult,
  catalog: ProductSku[] = PRODUCT_CATALOG,
): StoreDocument {
  let next: StoreDocument = {
    ...cloneDoc(doc),
    hero: {
      ...doc.hero,
      headline: auditResult.heroSuggestion.headline,
      subtitle: auditResult.heroSuggestion.subtitle,
      ctaLabel: auditResult.heroSuggestion.ctaLabel,
    },
  };

  for (const rec of auditResult.cardRecommendations) {
    const existingCard = next.cards[rec.cardId];
    if (!existingCard) continue;

    let updatedCard = applySmartCardPreset(existingCard, rec.recommendedPreset);
    if (rec.enableBadge) {
      updatedCard = { ...updatedCard, showSaleBadge: true };
    }

    if (rec.replacementSkuId) {
      const replacement = catalog.find((s) => s.id === rec.replacementSkuId);
      if (replacement) {
        updatedCard = { ...updatedCard, skuId: replacement.id };
        if (next.nodes[rec.cardId]) {
          next.nodes[rec.cardId] = {
            ...next.nodes[rec.cardId],
            name: replacement.title,
          };
        }
      }
    }

    next.cards[rec.cardId] = updatedCard;

    if (rec.moveToTop) {
      next = moveCardNode(next, rec.cardId, 'top');
      if (next.grid.sourceMode === 'dynamic') {
        const pinned = next.grid.dynamicRules.pinnedCardIds.filter((id) => id !== rec.cardId);
        next.grid.dynamicRules = {
          ...next.grid.dynamicRules,
          pinnedCardIds: [rec.cardId, ...pinned],
        };
      }
    }
  }
  return next;
}

export function buildSchemaOrgJsonLd(
  doc: StoreDocument,
  catalog: ProductSku[],
): string {
  const items = resolveGridCards(doc, catalog);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${doc.header.brandName} Catalog`,
    numberOfItems: items.length,
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      item: {
        '@type': 'Product',
        name: item.sku.title,
        sku: item.sku.sku,
        category: item.sku.category,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'USD',
          price: item.sku.price.toFixed(2),
          availability:
            item.sku.stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
      },
    })),
  };
  return JSON.stringify(schema, null, 2);
}

export function generateReactStorefrontCode(
  doc: StoreDocument,
  catalog: ProductSku[],
): string {
  const resolvedItems = resolveGridCards(doc, catalog);
  const gridItems = resolvedItems.map(({ cardId, card, sku }) => ({
    id: cardId,
    title: sku.title,
    sku: sku.sku,
    category: sku.category,
    price: sku.price,
    compareAtPrice: sku.compareAtPrice ?? null,
    stock: sku.stock,
    preset: card.preset,
  }));

  const webhooks = doc.webhooks ?? {
    enabled: true,
    target: 'telegram',
    endpointUrl: 'https://api.telegram.org/bot<TOKEN>/sendMessage',
    chatOrStoreId: '@kinetic_orders',
    includeSchemaOrg: true,
  };

  const schemaLd = webhooks.includeSchemaOrg
    ? buildSchemaOrgJsonLd(doc, catalog)
    : null;

  return `import React, { useState } from 'react';

const PRODUCTS = ${JSON.stringify(gridItems, null, 2)};
const WEBHOOK_CONFIG = ${JSON.stringify(webhooks, null, 2)};${
    schemaLd
      ? `\nconst SCHEMA_ORG_LD = ${JSON.stringify(JSON.parse(schemaLd), null, 2)};`
      : ''
  }

async function dispatchOrderWebhook(items) {
  if (!WEBHOOK_CONFIG.enabled || !WEBHOOK_CONFIG.endpointUrl) return;
  const payload =
    WEBHOOK_CONFIG.target === 'telegram'
      ? {
          chat_id: WEBHOOK_CONFIG.chatOrStoreId,
          text: \`New order (\${items.length} items): \${items.map((i) => i.title).join(', ')}\`,
        }
      : {
          source: 'store-engine-2.0',
          target: WEBHOOK_CONFIG.target,
          storeId: WEBHOOK_CONFIG.chatOrStoreId,
          items,
        };
  await fetch(WEBHOOK_CONFIG.endpointUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function ${doc.header.brandName.replace(/[^A-Za-z0-9]/g, '') || 'Kinetic'}Storefront() {
  const [cart, setCart] = useState([]);

  return (
    <div className="min-h-screen bg-white text-zinc-900">${
      schemaLd
        ? `\n      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SCHEMA_ORG_LD) }} />`
        : ''
    }
      <header className="border-b border-zinc-200 px-6 py-4 flex items-center justify-between">
        <span className="font-bold text-lg tracking-tight">${doc.header.brandName}</span>
        <nav className="flex items-center gap-6 text-sm text-zinc-600">
          ${doc.header.navLinks.map((l) => `<a href="#${l.toLowerCase()}">${l}</a>`).join('\n          ')}
        </nav>
        <button
          onClick={() => dispatchOrderWebhook(cart)}
          className="text-sm font-medium px-3 py-1 rounded border border-zinc-200 hover:bg-zinc-50"
        >
          Bag ({cart.length}) · Checkout
        </button>
      </header>

      <section className="max-w-6xl mx-auto px-6 py-10">
        <div className="rounded-xl bg-zinc-100 p-8 mb-8">
          <h1 className="text-3xl font-bold tracking-tight">${doc.hero.headline}</h1>
          <p className="mt-2 text-zinc-600 max-w-xl">${doc.hero.subtitle}</p>
          <button
            style={{ backgroundColor: '${doc.themeTokens.primaryAction}' }}
            className="mt-5 px-5 py-2.5 rounded-md text-sm font-semibold text-white"
          >
            ${doc.hero.ctaLabel}
          </button>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-${typeof doc.grid.columns === 'number' ? doc.grid.columns : 4}"
          style={{ rowGap: '${doc.grid.rowGap}px', columnGap: '${doc.grid.colGap}px' }}
        >
          {PRODUCTS.map((item) => (
            <article
              key={item.id}
              style={{ borderRadius: '${doc.themeTokens.radiusScale}px', borderColor: '${doc.themeTokens.border}' }}
              className="border p-4 flex flex-col justify-between bg-white"
            >
              <div>
                <span className="text-xs text-zinc-500">{item.category}</span>
                <h3 className="font-semibold text-sm mt-0.5">{item.title}</h3>
                <p className="font-bold text-sm mt-1 tabular-nums">\${item.price.toFixed(2)}</p>
              </div>
              <button
                onClick={() => setCart((prev) => [...prev, item])}
                disabled={item.stock === 0}
                style={{ backgroundColor: '${doc.themeTokens.primaryAction}' }}
                className="mt-4 w-full py-2 rounded text-xs font-semibold text-white disabled:opacity-40"
              >
                {item.stock === 0 ? 'Sold Out' : 'Add to Cart'}
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
`;
}

export function generateStandaloneHtmlBundle(
  doc: StoreDocument,
  catalog: ProductSku[],
): string {
  const resolvedItems = resolveGridCards(doc, catalog);
  const webhooks = doc.webhooks ?? {
    enabled: true,
    target: 'telegram',
    endpointUrl: 'https://api.telegram.org/bot<TOKEN>/sendMessage',
    chatOrStoreId: '@kinetic_orders',
    includeSchemaOrg: true,
  };

  const schemaTag = webhooks.includeSchemaOrg
    ? `\n  <script type="application/ld+json">\n${buildSchemaOrgJsonLd(doc, catalog)}\n  </script>`
    : '';

  const cardsHtml = resolvedItems
    .map(({ card, sku }) => {
      return `<article class="card">
        <div class="meta">${sku.category}</div>
        <h3>${sku.title}</h3>
        <div class="price">$${sku.price.toFixed(2)}${sku.compareAtPrice ? ` <s>$${sku.compareAtPrice.toFixed(2)}</s>` : ''}</div>
        <button onclick="addToBag('${sku.sku}', '${sku.title.replace(/'/g, '')}', ${sku.price})">${sku.stock === 0 ? 'Sold Out' : card.buttonLabel || 'Add to Cart'}</button>
      </article>`;
    })
    .join('\n      ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${doc.header.brandName} — Storefront</title>${schemaTag}
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #fff; color: #18181b; }
    header { display: flex; justify-content: space-between; align-items: center; padding: 16px 32px; border-bottom: 1px solid #e4e4e7; }
    main { max-width: 1120px; margin: 0 auto; padding: 32px 24px; }
    .hero { background: #f4f4f5; border-radius: 12px; padding: 36px; margin-bottom: 32px; }
    .grid { display: grid; grid-template-columns: repeat(${typeof doc.grid.columns === 'number' ? doc.grid.columns : 4}, minmax(0, 1fr)); gap: ${doc.grid.rowGap}px ${doc.grid.colGap}px; }
    .card { border: 1px solid ${doc.themeTokens.border}; border-radius: ${doc.themeTokens.radiusScale}px; padding: 16px; display: flex; flex-direction: column; gap: 6px; }
    .meta { font-size: 11px; color: #71717a; }
    .price { font-weight: 700; font-variant-numeric: tabular-nums; }
    .price s { color: #a1a1aa; font-weight: 400; margin-left: 6px; }
    button { margin-top: auto; background: ${doc.themeTokens.primaryAction}; color: #fff; border: 0; border-radius: 6px; padding: 10px; font-weight: 600; cursor: pointer; }
    @media (max-width: 768px) { .grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 480px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header><strong>${doc.header.brandName}</strong><button id="bag" onclick="submitOrderWebhook()">Bag (0) · Checkout</button></header>
  <main>
    <section class="hero">
      <h1>${doc.hero.headline}</h1>
      <p>${doc.hero.subtitle}</p>
      <button>${doc.hero.ctaLabel}</button>
    </section>
    <section class="grid">
      ${cardsHtml}
    </section>
  </main>
  <script>
    const cartItems = [];
    const WEBHOOK = ${JSON.stringify(webhooks)};
    function addToBag(sku, title, price) {
      cartItems.push({ sku, title, price });
      document.getElementById('bag').textContent = 'Bag (' + cartItems.length + ') · Checkout';
    }
    async function submitOrderWebhook() {
      if (!WEBHOOK.enabled || cartItems.length === 0) return;
      await fetch(WEBHOOK.endpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: WEBHOOK.target, storeId: WEBHOOK.chatOrStoreId, items: cartItems })
      });
    }
  </script>
</body>
</html>`;
}

