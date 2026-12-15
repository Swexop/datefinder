const test = require('node:test');
const assert = require('node:assert/strict');
const { decodePolyline, thinPath } = require('../providers/routing');

test('Google polyline çözümü (Google belgesindeki örnek)', () => {
  assert.deepEqual(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@'), [
    [38.5, -120.2],
    [40.7, -120.95],
    [43.252, -126.453],
  ]);
});

test('uzun yol 150 noktaya inceltilir, uçlar korunur', () => {
  const points = Array.from({ length: 1000 }, (_, i) => [41 + i / 1e4, 29 + i / 1e4]);
  const thin = thinPath(points);
  assert.ok(thin.length <= 150);
  assert.deepEqual(thin[0], points[0]);
  assert.deepEqual(thin.at(-1), [41.0999, 29.0999]);
});
