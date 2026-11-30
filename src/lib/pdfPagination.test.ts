import test from 'node:test';
import assert from 'node:assert/strict';
import { computePdfPageSlices } from './pdfPagination';

test('returns single slice when content fits on one A4 page', () => {
  const slices = computePdfPageSlices({
    totalHeight: 800,
    maxPageHeight: 1000,
    keepBlocks: [{ top: 0, bottom: 800 }],
  });
  assert.deepEqual(slices, [{ startY: 0, endY: 800 }]);
});

test('moves page cut upward to avoid slicing a keep-together row in half', () => {
  const slices = computePdfPageSlices({
    totalHeight: 1500,
    maxPageHeight: 1000,
    keepBlocks: [
      { top: 100, bottom: 300 },
      { top: 960, bottom: 1080 }, // straddles 1000
    ],
  });
  assert.equal(slices.length, 2);
  assert.equal(slices[0].startY, 0);
  assert.equal(slices[0].endY, 956);
  assert.equal(slices[1].startY, 956);
  assert.equal(slices[1].endY, 1500);
});

test('honors forced breakBefore offset for appendix section', () => {
  const slices = computePdfPageSlices({
    totalHeight: 1400,
    maxPageHeight: 1000,
    keepBlocks: [],
    breakBeforeOffsets: [720],
  });
  assert.deepEqual(slices, [
    { startY: 0, endY: 720 },
    { startY: 720, endY: 1400 },
  ]);
});
