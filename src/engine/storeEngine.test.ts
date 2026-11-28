import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialStoreDocument, PRODUCT_CATALOG } from './initialData';
import {
  applySmartCardPreset,
  calculateCartSummary,
  classifyConversionTier,
  convertUnitValue,
  createHistory,
  deleteCardNode,
  duplicateCardNode,
  formatUnitValue,
  getBreadcrumbPath,
  moveCardNode,
  pushHistory,
  redoHistory,
  resolveBindingValue,
  toggleNodeLock,
  toggleNodeVisibility,
  undoHistory,
  updateGridGap,
} from './storeEngine';

test('hierarchy has unique Product Catalog and separates global vs page nodes', () => {
  const doc = createInitialStoreDocument();
  const catalogNodes = Object.values(doc.nodes).filter((n) => n.kind === 'catalog');
  assert.equal(catalogNodes.length, 1);
  assert.equal(doc.globalOrder.length, 3);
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

test('duplicate, move, and delete card node keep grid order consistent', () => {
  const doc = createInitialStoreDocument();
  const { doc: afterDup, newCardId } = duplicateCardNode(doc, 'card-1');
  assert.equal(afterDup.nodes['page-grid'].childrenIds[1], newCardId);
  assert.equal(afterDup.nodes['page-grid'].childrenIds.length, 9);

  const afterMove = moveCardNode(afterDup, newCardId, 'prev');
  assert.equal(afterMove.nodes['page-grid'].childrenIds[0], newCardId);

  const { doc: afterDel, nextSelectedId } = deleteCardNode(afterMove, newCardId);
  assert.equal(afterDel.nodes['page-grid'].childrenIds.length, 8);
  assert.equal(afterDel.cards[newCardId], undefined);
  assert.equal(nextSelectedId, 'card-1');
});

test('visibility and lock toggles mutate only target node immutably', () => {
  const doc = createInitialStoreDocument();
  const hidden = toggleNodeVisibility(doc, 'page-hero');
  assert.equal(doc.nodes['page-hero'].visible, true);
  assert.equal(hidden.nodes['page-hero'].visible, false);

  const locked = toggleNodeLock(hidden, 'page-hero');
  assert.equal(locked.nodes['page-hero'].locked, true);
});

test('linked and unlinked grid gap updates behave accurately', () => {
  const doc = createInitialStoreDocument();
  const linked = updateGridGap(doc.grid, 'row', 32);
  assert.equal(linked.rowGap, 32);
  assert.equal(linked.colGap, 32);

  const unlinked = updateGridGap({ ...linked, gapLinked: false }, 'col', 12);
  assert.equal(unlinked.rowGap, 32);
  assert.equal(unlinked.colGap, 12);
});

test('unit formatting and conversion handle px, rem, and % cleanly', () => {
  assert.equal(formatUnitValue({ value: 8, unit: 'px' }), '8px');
  const rem = convertUnitValue({ value: 16, unit: 'px' }, 'rem');
  assert.deepEqual(rem, { value: 1, unit: 'rem' });
  const backPx = convertUnitValue(rem, 'px');
  assert.deepEqual(backPx, { value: 16, unit: 'px' });
});

test('Smart Card presets and data bindings resolve expected values', () => {
  const doc = createInitialStoreDocument();
  const quick = applySmartCardPreset(doc.cards['card-1'], 'quick-order');
  assert.equal(quick.preset, 'quick-order');
  assert.equal(quick.buttonLabel, 'Quick Add');

  const minimal = applySmartCardPreset(quick, 'minimal');
  assert.equal(minimal.showOriginalPrice, false);
  assert.equal(minimal.showSaleBadge, false);

  assert.equal(resolveBindingValue(PRODUCT_CATALOG[0], 'product.price'), '$128.00');
  assert.equal(resolveBindingValue(PRODUCT_CATALOG[2], 'product.badge'), 'Limited Drop');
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

test('cart summary and heatmap tier classification compute exact results', () => {
  const summary = calculateCartSummary(
    [
      { skuId: 'sku-01', size: '42', quantity: 1 },
      { skuId: 'sku-02', size: 'L', quantity: 1 },
    ],
    250,
  );
  assert.equal(summary.itemCount, 2);
  assert.equal(summary.subtotal, 212);
  assert.equal(summary.remainingForFreeShipping, 38);
  assert.equal(summary.freeShippingProgress, 85);

  assert.equal(classifyConversionTier(19.6), 'high');
  assert.equal(classifyConversionTier(11.4), 'medium');
  assert.equal(classifyConversionTier(6.4), 'low');
});
