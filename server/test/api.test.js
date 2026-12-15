// Uç noktaların girdi doğrulaması. Geçersiz istekler dış servislere gitmeden reddedilmeli.
const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');

// Bir şey yanlışlıkla dışarı çıkmaya çalışırsa test başarısız olsun
const blocked = async (url) => {
  throw new Error(`Testte dış istek: ${url}`);
};
axios.get = blocked;
axios.post = blocked;

const app = require('../index');

let base;
let server;
test.before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const post = (path, body) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('kaynak listesi', async () => {
  const res = await fetch(`${base}/api/providers`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.osm, true);
  assert.equal(typeof data.google, 'boolean');
});

test('hava durumu: eksik ya da bozuk girdi 400', async () => {
  for (const q of ['', '?lat=41&lng=29', '?lat=91&lng=29&date=2026-12-15', '?lat=41&lng=29&date=15.12.2026']) {
    const res = await fetch(`${base}/api/weather${q}`);
    assert.equal(res.status, 400, q);
  }
});

test('yol: geçersiz nokta ya da ulaşım türü 400', async () => {
  const a = { lat: 40.98, lng: 29.02 };
  assert.equal((await post('/api/leg', { from: a })).status, 400);
  assert.equal((await post('/api/leg', { from: a, to: { lat: 'x', lng: 29 }, mode: 'walk' })).status, 400);
  assert.equal((await post('/api/leg', { from: a, to: a, mode: 'uçak' })).status, 400);
});

test('yorum analizi: geçersiz mekân kimliği 400', async () => {
  const res = await fetch(`${base}/api/analyze-place/${encodeURIComponent('../../etc')}`);
  assert.equal(res.status, 400);
});
