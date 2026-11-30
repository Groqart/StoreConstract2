import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampFreeformElementBounds,
  computeAutoScaleMetrics,
  createDefaultFreeformSection,
  createFreeformElement,
  renderFreeformSectionStaticHtml,
  reorderFreeformLayer,
  snapPctToGrid,
} from './freeformEngine.ts';
import { PRODUCT_CATALOG } from './initialData.ts';

test('snapPctToGrid snaps values cleanly to 12-column grid', () => {
  assert.equal(snapPctToGrid(9), 8.33);
  assert.equal(snapPctToGrid(24.5), 25);
  assert.equal(snapPctToGrid(110), 100);
  assert.equal(snapPctToGrid(-5), 0);
});

test('computeAutoScaleMetrics scales height proportionally when auto-scale is active', () => {
  const sec = createDefaultFreeformSection('ff-1');
  sec.scaleMode = 'auto-scale';
  sec.baseWidthPx = 1200;
  sec.baseHeightPx = 400;

  const mobile = computeAutoScaleMetrics(sec, 600);
  assert.equal(mobile.scale, 0.5);
  assert.equal(mobile.renderedHeightPx, 200);

  sec.scaleMode = 'fixed-grid';
  const fixed = computeAutoScaleMetrics(sec, 600);
  assert.equal(fixed.scale, 1);
  assert.equal(fixed.renderedHeightPx, 400);
});

test('reorderFreeformLayer adjusts zIndex ordering cleanly', () => {
  const a = { ...createFreeformElement('text', 1), id: 'a' };
  const b = { ...createFreeformElement('shape', 2), id: 'b' };
  const c = { ...createFreeformElement('button', 3), id: 'c' };

  const moved = reorderFreeformLayer([a, b, c], 'a', 'front');
  const map = Object.fromEntries(moved.map((el) => [el.id, el.zIndex]));
  assert.equal(map['b'], 1);
  assert.equal(map['c'], 2);
  assert.equal(map['a'], 3);
});

test('clampFreeformElementBounds constrains coordinates within 0..100%', () => {
  const el = createFreeformElement('shape', 1);
  el.xPct = 92;
  el.widthPct = 25;
  el.yPx = -10;
  const clamped = clampFreeformElementBounds(el);
  assert.equal(clamped.xPct, 75);
  assert.equal(clamped.yPx, 0);
});

test('renderFreeformSectionStaticHtml produces percentage coordinates and auto-scale data attributes', () => {
  const sec = createDefaultFreeformSection('ff-hero');
  const html = renderFreeformSectionStaticHtml(sec, PRODUCT_CATALOG);
  assert.ok(html.includes('data-scale-mode="auto-scale"'));
  assert.ok(html.includes('left:8.33%'));
  assert.ok(html.includes('position:relative'));
});
