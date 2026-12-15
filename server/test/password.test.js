// APP_PASSWORD ayarlıyken parola kapısı. Adresler vekil başlığıyla taklit edilir (TRUST_PROXY=1).
const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');

axios.get = axios.post = async (url) => {
  throw new Error(`Testte dış istek: ${url}`);
};
process.env.APP_PASSWORD = 'dogru-parola';
process.env.TRUST_PROXY = '1';
const app = require('../index');

let base;
let server;
test.before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const basic = (pw) => 'Basic ' + Buffer.from(`kim:${pw}`).toString('base64');
const get = (ip, pw) =>
  fetch(`${base}/api/providers`, { headers: { 'X-Forwarded-For': ip, ...(pw ? { Authorization: basic(pw) } : {}) } });

test('parolasız ve yanlış parola 401, doğru parola geçer', async () => {
  const none = await get('203.0.113.1');
  assert.equal(none.status, 401);
  assert.match(none.headers.get('www-authenticate'), /^Basic /);
  assert.equal((await get('203.0.113.1', 'yanlis')).status, 401);
  assert.equal((await get('203.0.113.1', 'dogru-parola')).status, 200);
});

test('20 yanlış denemeden sonra o adres kilitlenir, başkası etkilenmez', async () => {
  for (let i = 0; i < 20; i++) await get('203.0.113.2', `yanlis${i}`);
  const locked = await get('203.0.113.2', 'dogru-parola');
  assert.equal(locked.status, 429);
  assert.ok(Number(locked.headers.get('retry-after')) > 0);
  assert.equal((await get('203.0.113.3', 'dogru-parola')).status, 200);
});

test('IPv6 adresini değiştirmek kilidi aşmaz (/56 tek adres sayılır)', async () => {
  for (let i = 0; i < 20; i++) await get(`2001:db8:5:${i.toString(16)}::1`, `yanlis${i}`);
  assert.equal((await get('2001:db8:5:ff:abcd::9', 'dogru-parola')).status, 429);
  assert.equal((await get('2001:db8:6::1', 'dogru-parola')).status, 200);
});
