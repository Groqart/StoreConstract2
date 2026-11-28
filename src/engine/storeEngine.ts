import {
  CardConfig,
  CartItem,
  CssUnit,
  GridConfig,
  HistoryState,
  ProductSku,
  SmartCardPreset,
  StoreDocument,
  StoreNode,
  UnitValue,
} from './types';
import { PRODUCT_CATALOG } from './initialData';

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
      }
    : {
        id: newCardId,
        skuId: sku.id,
        preset,
        imageFit: 'contain',
        textAlign: 'left',
        showOriginalPrice: true,
        showSaleBadge: true,
        priceTypography: 'bold',
        buttonLabel: 'Add to Cart',
        buttonRadius: { value: 6, unit: 'px' },
        cardRadius: { value: 10, unit: 'px' },
        cardPadding: 12,
        bindings: {
          titleField: 'product.title',
          priceField: 'product.price',
          compareField: 'product.compareAtPrice',
          badgeField: 'product.badge',
        },
        states: {
          normal: {
            buttonBg: '#18181B',
            buttonText: '#FFFFFF',
            cardBg: '#FFFFFF',
            imageScale: 1,
            cardLiftY: 0,
            shadowLevel: 'none',
            borderColor: '#E4E4E7',
          },
          hover: {
            buttonBg: '#2563EB',
            buttonText: '#FFFFFF',
            cardBg: '#FAFAFA',
            imageScale: 1.05,
            cardLiftY: -2,
            shadowLevel: 'md',
            borderColor: '#D4D4D8',
          },
          active: {
            buttonBg: '#1D4ED8',
            buttonText: '#FFFFFF',
            cardBg: '#F4F4F5',
            imageScale: 0.98,
            cardLiftY: 0,
            shadowLevel: 'sm',
            borderColor: '#2563EB',
          },
        },
      };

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
    next.nodes['page-grid'].childrenIds.push(newCardId);
  }
  return { doc: next, newCardId };
}

export function moveCardNode(
  doc: StoreDocument,
  cardId: string,
  direction: 'prev' | 'next',
): StoreDocument {
  const gridNode = doc.nodes['page-grid'];
  if (!gridNode) return doc;
  const idx = gridNode.childrenIds.indexOf(cardId);
  if (idx === -1) return doc;
  const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= gridNode.childrenIds.length) return doc;

  const next = cloneDoc(doc);
  const children = next.nodes['page-grid'].childrenIds;
  const [removed] = children.splice(idx, 1);
  children.splice(targetIdx, 0, removed);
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
): GridConfig {
  const clamped = Math.max(0, Math.min(64, Math.round(value)));
  if (grid.gapLinked) {
    return {
      ...grid,
      rowGap: clamped,
      colGap: clamped,
    };
  }
  return axis === 'row'
    ? { ...grid, rowGap: clamped }
    : { ...grid, colGap: clamped };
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
  // %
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

export function resolveBindingValue(
  sku: ProductSku,
  field: 'product.title' | 'product.sku' | 'product.price' | 'product.compareAtPrice' | 'product.badge' | 'product.category',
): string {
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
  }
}

export type HeatmapTier = 'high' | 'medium' | 'low';

export function classifyConversionTier(addToCartRate: number): HeatmapTier {
  if (addToCartRate >= 14) return 'high';
  if (addToCartRate >= 9) return 'medium';
  return 'low';
}

export function calculateCartSummary(
  items: CartItem[],
  freeShippingThreshold: number,
  catalog: ProductSku[] = PRODUCT_CATALOG,
): {
  itemCount: number;
  subtotal: number;
  remainingForFreeShipping: number;
  freeShippingProgress: number;
} {
  let itemCount = 0;
  let subtotal = 0;
  for (const item of items) {
    const sku = catalog.find((p) => p.id === item.skuId);
    if (!sku) continue;
    itemCount += item.quantity;
    subtotal += sku.price * item.quantity;
  }
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - subtotal);
  const freeShippingProgress =
    freeShippingThreshold > 0
      ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))
      : 100;
  return {
    itemCount,
    subtotal,
    remainingForFreeShipping,
    freeShippingProgress,
  };
}
