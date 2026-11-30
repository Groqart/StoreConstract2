import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQrMatrix, generateQrSvgString } from './qrCodeSvg';

test('generateQrMatrix creates valid odd-dimension QR matrix with 7x7 finder patterns', () => {
  const matrix = generateQrMatrix('https://store-engine.local/store/kinetic-studio');
  const size = matrix.length;
  assert.ok(size >= 21);
  assert.equal(size % 4, 1);
  assert.equal(matrix[0].length, size);

  // Top-left finder corners (0,0), (0,6), (6,0), center (3,3) should be dark; (1,1) light
  assert.equal(matrix[0][0], true);
  assert.equal(matrix[0][6], true);
  assert.equal(matrix[6][0], true);
  assert.equal(matrix[3][3], true);
  assert.equal(matrix[1][1], false);

  // Top-right finder
  assert.equal(matrix[0][size - 1], true);
  assert.equal(matrix[0][size - 7], true);
  // Bottom-left finder
  assert.equal(matrix[size - 1][0], true);
  assert.equal(matrix[size - 7][0], true);
});

test('generateQrSvgString outputs crisp self-contained SVG markup', () => {
  const svg = generateQrSvgString('http://localhost:3000/store/nordic', { sizePx: 148 });
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes('width="148"'));
  assert.ok(svg.includes('height="148"'));
  assert.ok(svg.includes('<path d="M'));
  assert.ok(svg.endsWith('</svg>'));
});
