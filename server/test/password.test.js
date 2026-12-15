// APP_PASSWORD ayarlıyken parola kapısı. Adresler vekil başlığıyla taklit edilir (TRUST_PROXY=1).
const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');

axios.get = axios.post = async (url) => {
  throw new Error(`Testte dış istek: ${url}`);
};
process.env.APP_PASSWORD = 'dogru-parola-uzun-ve-rastgele';
process.env.TRUST_PROXY = '1';
const app = require('../index');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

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

test('16 karakterden kısa parolayla sunucu başlamaz', () => {
  const r = spawnSync(process.execPath, ['-e', "require('./index')"], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, APP_PASSWORD: 'kisa-parola' },
    encoding: 'utf8',
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /en az 16 karakter/);
});

test('parolasız ve yanlış parola 401, doğru parola geçer', async () => {
  const none = await get('203.0.113.1');
  assert.equal(none.status, 401);
  assert.match(none.headers.get('www-authenticate'), /^Basic /);
  assert.equal((await get('203.0.113.1', 'yanlis')).status, 401);
  assert.equal((await get('203.0.113.1', 'dogru-parola-uzun-ve-rastgele')).status, 200);
});

test('20 yanlış denemeden sonra o adres kilitlenir, başkası etkilenmez', async () => {
  for (let i = 0; i < 20; i++) await get('203.0.113.2', `yanlis${i}`);
  const locked = await get('203.0.113.2', 'dogru-parola-uzun-ve-rastgele');
  assert.equal(locked.status, 429);
  assert.ok(Number(locked.headers.get('retry-after')) > 0);
  assert.equal((await get('203.0.113.3', 'dogru-parola-uzun-ve-rastgele')).status, 200);
});

test('IPv6 adresini değiştirmek kilidi aşmaz (/56 tek adres sayılır)', async () => {
  for (let i = 0; i < 20; i++) await get(`2001:db8:5:${i.toString(16)}::1`, `yanlis${i}`);
  assert.equal((await get('2001:db8:5:ff:abcd::9', 'dogru-parola-uzun-ve-rastgele')).status, 429);
  assert.equal((await get('2001:db8:6::1', 'dogru-parola-uzun-ve-rastgele')).status, 200);
});
