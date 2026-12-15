// Google için günlük istek sayacı: ücretsiz kotayı aşmamak için uygulama içi ikinci güvenlik katmanı.
// Asıl sınır Google Cloud'daki "Quotas" ayarıdır; bu sayaç o ayar yanlışlıkla değişse bile durur.
//
// Sayım sunucu yeniden başlasa da kaybolmasın diye server/data/google-usage.json dosyasında tutulur.
// Google kotaları Pasifik saatiyle gece yarısı sıfırlandığı için gün de o saat dilimine göre hesaplanır.
const fs = require('fs-extra');
const path = require('path');
const { ProviderError } = require('./geo');

const USAGE_FILE =
  process.env.GOOGLE_USAGE_FILE || path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'data'), 'google-usage.json');

const isOff = (raw) => ['off', 'kapali', 'kapalı', 'false', '0'].includes(String(raw ?? '').trim().toLowerCase());

// Sınır isteğe bağlıdır: GOOGLE_DAILY_LIMIT=off hepsini, bir API'nin değişkenine "off" ya da 0 yazmak
// sadece onu kapatır. Kapalı sınır null olur; istekler yine sayılır ama engellenmez.
function readLimit(name, fallback) {
  if (isOff(process.env.GOOGLE_DAILY_LIMIT) || isOff(process.env[name])) return null;
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

// Varsayılanlar ücretsiz kotaların altında kalacak şekilde seçildi:
// Geocoding ayda 10.000 (günde 100 -> ~3.100), Places en düşük 1.000 (günde 30 -> ~930).
const LIMITS = {
  geocode: readLimit('GOOGLE_DAILY_LIMIT_GEOCODE', 100),
  places: readLimit('GOOGLE_DAILY_LIMIT_PLACES', 30),
  // Routes API: toplu taşıma Essentials (ayda 10.000), trafikli araba Pro (ayda 5.000) ücretsiz.
  routes: readLimit('GOOGLE_DAILY_LIMIT_ROUTES', 100),
};

if (LIMITS.geocode === null || LIMITS.places === null || LIMITS.routes === null) {
  console.warn('Uyarı: Google günlük sınırı kapalı. Ücretsiz kotayı aşmamak için Google Cloud\'daki kota ayarına güveniliyor.');
}

const LABELS = { geocode: 'konum araması', places: 'mekân araması ve yorum özeti', routes: 'ulaşım hesabı' };

function today() {
  // "2026-12-14" biçiminde, Pasifik saatine göre
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
}

let state = null; // { day, counts: { geocode, places } }
let writing = Promise.resolve();

async function load() {
  if (!state) {
    try {
      state = await fs.readJson(USAGE_FILE);
    } catch {
      state = null;
    }
    if (!state || typeof state.counts !== 'object') state = { day: today(), counts: {} };
  }
  if (state.day !== today()) state = { day: today(), counts: {} };
  return state;
}

function save() {
  const snapshot = JSON.parse(JSON.stringify(state));
  writing = writing.then(() => fs.outputJson(USAGE_FILE, snapshot, { spaces: 2 })).catch((err) => {
    console.error('Google kullanım sayacı kaydedilemedi:', err.message);
  });
  return writing;
}

// Verilen API'lerin hepsinde yer varsa sayaçları birer artırır; biri doluysa hiçbirini artırmadan hata fırlatır.
// Böylece örneğin Places sınırı doluyken boş yere Geocoding isteği harcanmaz.
async function reserve(kinds) {
  const s = await load();
  const full = kinds.find((k) => LIMITS[k] !== null && (s.counts[k] || 0) >= LIMITS[k]);
  if (full) {
    throw new ProviderError(
      `Bugünkü Google sınırı doldu (${LABELS[full]}: ${LIMITS[full]} istek). ` +
        'Ücretsiz kotayı aşmamak için uygulama durdu; yarın sıfırlanır. Bu arada OpenStreetMap ile arayabilirsin.',
      { code: 'GOOGLE_UNAVAILABLE', status: 429 }
    );
  }
  for (const k of kinds) s.counts[k] = (s.counts[k] || 0) + 1;
  await save();
}

async function usage() {
  const s = await load();
  const result = {};
  for (const k of Object.keys(LIMITS)) result[k] = { used: s.counts[k] || 0, limit: LIMITS[k] };
  return result;
}

module.exports = { reserve, usage, LIMITS, _filePath: USAGE_FILE };
