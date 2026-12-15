const express = require('express');
const axios = require('axios');
const cors = require('cors');
const fs = require('fs-extra');
const path = require('path');
const crypto = require('crypto');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
app.disable('x-powered-by');

// Bir barındırma servisinin vekil sunucusu arkasındaysa (Render, Fly, Nginx…) gerçek istemci IP'si
// için: TRUST_PROXY=1. Hız sınırları IP'ye göre sayar.
if (process.env.TRUST_PROXY) {
  const v = process.env.TRUST_PROXY;
  app.set('trust proxy', /^\d+$/.test(v) ? Number(v) : v);
}

// İnternete açılınca isteğe bağlı parola: APP_PASSWORD ayarlıysa tarayıcı parola sorar
// (kullanıcı adı önemsiz). Yanlış denemeler IP başına sınırlı. HTTPS arkasında kullanılmalı.
const APP_PASSWORD = process.env.APP_PASSWORD || '';
// Deneme sınırı çok geniş bir saldırıda (binlerce ağ) tek başına yetmez; asıl koruma parolanın gücü.
// Kısa parolayla sunucu hiç başlamaz.
const MIN_PASSWORD_LENGTH = 16;
if (APP_PASSWORD && APP_PASSWORD.length < MIN_PASSWORD_LENGTH) {
  throw new Error(
    `APP_PASSWORD en az ${MIN_PASSWORD_LENGTH} karakter olmalı. Rastgele bir parola için: openssl rand -base64 24`
  );
}
if (APP_PASSWORD) {
  const digest = (s) => crypto.createHash('sha256').update(s).digest();
  const expected = digest(APP_PASSWORD);
  // Sadece yanlış denemeler sayılır: adres başına 15 dakikada 20. IPv6'da adres değiştirmek kolay olduğu
  // için /56 alt ağ tek adres sayılır. Süresi dolmamış kayıt hiç silinmez. Tablo dolarsa (çok geniş bir
  // saldırı) yeni adreslerin yanlış denemeleri kaydedilmez ama doğru parola her zaman geçer: saldırgan
  // kimseyi dışarıda bırakamaz. Bu yüzden APP_PASSWORD uzun ve rastgele olmalı.
  const FAIL_WINDOW_MS = 15 * 60 * 1000;
  const FAIL_LIMIT = 20;
  const MAX_TRACKED = 10000;
  const failures = new Map(); // adres -> { count, resetAt }
  // Süresi dolan kayıtlar dakikada bir temizlenir (istek başına tarama yok)
  setInterval(() => {
    const now = Date.now();
    for (const [k, e] of failures) if (e.resetAt <= now) failures.delete(k);
  }, 60 * 1000).unref();
  const tooMany = (res, resetAt) => {
    res.set('Retry-After', String(Math.max(1, Math.ceil((resetAt - Date.now()) / 1000))));
    return res.status(429).send('Çok fazla yanlış parola denemesi. Biraz sonra tekrar dene.');
  };
  app.use((req, res, next) => {
    const now = Date.now();
    const key = ipKeyGenerator(req.ip || '');
    let entry = failures.get(key);
    if (entry && entry.resetAt <= now) {
      failures.delete(key);
      entry = undefined;
    }
    if (entry && entry.count >= FAIL_LIMIT) return tooMany(res, entry.resetAt);
    const [scheme, encoded] = String(req.headers.authorization || '').split(' ');
    if (scheme === 'Basic' && encoded) {
      const decoded = Buffer.from(encoded, 'base64').toString('utf8');
      const password = decoded.slice(decoded.indexOf(':') + 1);
      if (crypto.timingSafeEqual(digest(password), expected)) return next();
      if (entry) entry.count += 1;
      else if (failures.size < MAX_TRACKED) failures.set(key, { count: 1, resetAt: now + FAIL_WINDOW_MS });
    }
    res.set('WWW-Authenticate', 'Basic realm="DateFinder", charset="UTF-8"');
    res.status(401).send('Parola gerekli.');
  });
}
// Sadece kendi istemcimizin (Parcel varsayılanı: 1234) istek atmasına izin ver.
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:1234,http://127.0.0.1:1234')
  .split(',')
  .map((o) => o.trim());

app.use(cors({ origin: CLIENT_ORIGINS }));
app.use(express.json({ limit: '100kb' }));

// .env yüklendikten sonra gelmeli: sağlayıcılar anahtarları yüklenirken okur.
const google = require('./providers/google');
const osm = require('./providers/osm');
const googleQuota = require('./providers/googleQuota');
const routing = require('./providers/routing');
const weather = require('./providers/weather');

const OPENAI_KEY = process.env.OPENAI_KEY;

if (!google.isConfigured()) console.warn('UYARI: GOOGLE_API_KEY yok; sadece OpenStreetMap ile arama yapılabilir');
if (!OPENAI_KEY) console.warn('UYARI: OPENAI_KEY yok; yorum özetleri çalışmaz');

const PROVIDERS = { google, osm };

// Kayıtlar ve Google sayacı burada. Sunucuda kalıcı bir diske yönlendirmek için: DATA_DIR=/data
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const ROUTES_FILE = path.join(DATA_DIR, 'routes.json');

async function readRoutes() {
  try {
    const routes = await fs.readJson(ROUTES_FILE);
    return Array.isArray(routes) ? routes : [];
  } catch {
    return [];
  }
}

async function writeRoutes(routes) {
  await fs.outputJson(ROUTES_FILE, routes, { spaces: 2 });
}

// Sağlayıcı hatalarını istemcinin gösterebileceği biçimde döndürür.
function sendError(res, err, fallback) {
  if (err.code || err.status) {
    return res.status(err.status || 502).json({ success: false, error: err.message, code: err.code });
  }
  console.error(err);
  return res.status(500).json({ success: false, error: fallback });
}

// --- HANGİ KAYNAKLAR KULLANILABİLİR ---
app.get('/api/providers', async (req, res) => {
  res.json({
    google: google.isConfigured(),
    googleUsage: await googleQuota.usage(), // { geocode: { used, limit }, places: { used, limit } }
    osm: true,
    osmBackend: osm.backend(), // 'geoapify' (anahtarlı, güvenilir) ya da 'overpass' (anahtarsız)
    reviewSummaries: google.isConfigured() && Boolean(OPENAI_KEY),
  });
});

// --- SEARCH ---
app.post('/api/search', async (req, res) => {
  const { location, category, source = 'google' } = req.body || {};
  if (!location || typeof location !== 'string' || location.length > 120) {
    return res.status(400).json({ error: 'location gerekli' });
  }
  const provider = PROVIDERS[source];
  if (!provider) return res.status(400).json({ error: 'geçersiz kaynak' });

  try {
    const { origin, results } = await provider.searchPlaces(location.trim(), category);
    res.json({ source, origin, results });
  } catch (err) {
    sendError(res, err, 'Arama sırasında sunucu hatası oluştu.');
  }
});

// --- ADRES ÇÖZME (rotanın başlangıç noktası için) ---
// Google kotasını harcamamak için her zaman OpenStreetMap tarafı kullanılır.
app.get('/api/geocode', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q || q.length > 120) return res.status(400).json({ error: 'q gerekli' });
  try {
    res.json(await osm.geocode(q)); // { lat, lng, label }
  } catch (err) {
    sendError(res, err, 'Adres bulunamadı.');
  }
});

// --- İKİ DURAK ARASI ULAŞIM ---
// { from: {lat,lng}, to: {lat,lng}, mode: 'walk'|'transit'|'drive', departAt: ISO }
const isPoint = (p) =>
  p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;

// Hız sınırı: aynı adresten (IPv6'da aynı /56 bloğundan) dakikada en fazla 60 ulaşım isteği
const legLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Çok fazla istek. Bir dakika sonra tekrar dene.' },
});

app.post('/api/leg', legLimiter, async (req, res) => {
  const { from, to, mode, departAt } = req.body || {};
  if (!isPoint(from) || !isPoint(to)) return res.status(400).json({ error: 'from ve to gerekli' });
  if (!routing.MODES.includes(mode)) return res.status(400).json({ error: 'geçersiz ulaşım türü' });
  const when = new Date(departAt);
  const now = Date.now();
  // Google toplu taşıma için 7 gün geri, 100 gün ileri kabul ediyor; dışındaysa şimdiki saat.
  const depart = Number.isFinite(when.getTime()) && when > now - 7 * 864e5 && when < now + 100 * 864e5 ? when : new Date();
  try {
    res.json(await routing.leg({ from, to, mode, departAt: depart }));
  } catch (err) {
    sendError(res, err, 'Ulaşım bilgisi alınamadı.');
  }
});

// --- HAVA DURUMU ---
// GET /api/weather?lat=..&lng=..&date=YYYY-MM-DD  -> { hours: [{ time, temp, rain, code }] }
const weatherLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Çok fazla istek. Bir dakika sonra tekrar dene.' },
});

app.get('/api/weather', weatherLimiter, async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const date = String(req.query.date || '');
  if (!isPoint({ lat, lng }) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'lat, lng ve date (YYYY-AA-GG) gerekli' });
  }
  try {
    res.json(await weather.hourly({ lat, lng, date }));
  } catch (err) {
    sendError(res, err, 'Hava tahmini alınamadı.');
  }
});

// Rotanın başlangıç adresi: sadece beklenen alanlar, makul uzunlukta.
// (O anki konum hiç gönderilmez; kayıtlara yalnızca kullanıcının yazdığı adres girer.)
function cleanStart(start) {
  if (!start || typeof start !== 'object') return null;
  const { query, label, lat, lng } = start;
  if (typeof query !== 'string' || !query.trim() || query.length > 120) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { query: query.trim(), label: typeof label === 'string' ? label.slice(0, 120) : query.trim(), lat, lng };
}

// --- SAVE ROUTE ---
app.post('/api/save-route', async (req, res) => {
  try {
    const { routeName, stops, notes, startTime, start } = req.body || {};
    if (!Array.isArray(stops) || stops.length < 2) {
      return res.status(400).json({ success: false, error: 'stops (>=2) required' });
    }
    if (stops.length > 25 || String(notes || '').length > 2000 || String(routeName || '').length > 200) {
      return res.status(400).json({ success: false, error: 'rota çok büyük' });
    }

    const routes = await readRoutes();
    const newRoute = {
      id: Date.now().toString(),
      title: routeName || `Route ${new Date().toISOString()}`,
      stops,
      notes: notes || '',
      startTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(startTime || '') ? startTime : null,
      start: cleanStart(start),
      createdAt: new Date().toISOString()
    };

    routes.push(newRoute);
    await writeRoutes(routes);

    return res.json({ success: true, route: newRoute });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, error: 'save failed' });
  }
});

// --- GET ROUTES ---
app.get("/api/routes", async (req, res) => {
  res.json({ routes: await readRoutes() });
});

// --- DELETE ROUTE ---
app.delete("/api/routes/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const routes = await readRoutes();
    await writeRoutes(routes.filter((r) => r.id !== id));

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "delete failed" });
  }
});

// --- PLACE ANALYZE (Fiyat ve Yapay Zeka Yorum Analizi; sadece Google mekânları) ---
async function analyzeReviewsWithOpenAI(reviewsArray = [], placeName = '') {
  if (!OPENAI_KEY) throw new Error('OPENAI_KEY not set');
  const MAX_CHARS = 12000;
  let collected = '';
  for (const r of reviewsArray) {
    const txt = (r.text || '').trim();
    if (!txt) continue;
    if ((collected.length + txt.length) > MAX_CHARS) break;
    collected += `- ${r.author_name || 'Anonim'} (${new Date((r.time||0)*1000).toLocaleDateString()}): ${txt}\n`;
  }
  if (!collected) return { summary: 'Yorum bulunamadı.', positives: [], negatives: [], price_assessment: '', top_concerns: [], analyzedCount: 0 };

  const systemPrompt = `Sen kısa, net ve tarafsız bir yorum analizi uzmanısın. Gelen kullanıcı yorumlarını özetle, olumlu/olumsuz yönleri maddele, fiyat-memnuniyet dengesi hakkında kısa yorum ver ve olası dikkat edilmesi gereken 3 noktayı belirt. JSON formatında dön.`;

  const userPrompt = `Mekan: ${placeName}\n\nYorumlar:\n${collected}\n\nKısa, net ve Türkçe bir analiz üret. JSON kurallarına uy.`;

  const openaiResp = await axios.post(
    'https://api.openai.com/v1/chat/completions',
    {
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 800,
      temperature: 0.0
    },
    { headers: { Authorization: `Bearer ${OPENAI_KEY}` } }
  );

  const text = openaiResp.data?.choices?.[0]?.message?.content || '';
  try {
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    const jsonText = (firstBrace !== -1 && lastBrace !== -1) ? text.substring(firstBrace, lastBrace + 1) : text;
    const parsed = JSON.parse(jsonText);
    return {
      summary: parsed.summary || '',
      positives: parsed.positives || [],
      negatives: parsed.negatives || [],
      price_assessment: parsed.price_assessment || '',
      top_concerns: parsed.top_concerns || [],
      analyzedCount: parsed.analyzedCount || reviewsArray.length
    };
  } catch {
    return { summary: text.slice(0, 4000), positives: [], negatives: [], price_assessment: '', top_concerns: [], analyzedCount: reviewsArray.length };
  }
}

const ANALYSIS_TTL_MS = 24 * 60 * 60 * 1000;
const analysisCache = new Map(); // placeId -> { at, body }

app.get('/api/analyze-place/:placeId', async (req, res) => {
  try {
    const placeId = req.params.placeId;
    if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) {
      return res.status(400).json({ success: false, error: 'geçersiz placeId' });
    }

    // Aynı mekân için tekrar tekrar ücretli Google/OpenAI çağrısı yapma.
    const cached = analysisCache.get(placeId);
    if (cached && Date.now() - cached.at < ANALYSIS_TTL_MS) return res.json(cached.body);

    const details = await google.getPlaceDetails(placeId);
    const price_level = details.price_level ?? null;
    const rating = details.rating ?? null;
    const user_ratings_total = details.user_ratings_total ?? 0;
    const reviews = Array.isArray(details.reviews) ? details.reviews : [];

    let analysis;
    try {
      analysis = await analyzeReviewsWithOpenAI(reviews, details.name || '');
    } catch {
      analysis = { summary: 'AI özeti alınamadı.', positives: [], negatives: [], price_assessment: '', top_concerns: [], analyzedCount: reviews.length };
    }

    const SERVES = ['breakfast', 'brunch', 'lunch', 'dinner', 'beer', 'wine', 'vegetarian_food'];
    const mapsUrl = /^https:\/\/maps\.google\.com\//.test(details.url || '') ? details.url : null;
    const body = {
      success: true,
      place: {
        place_id: placeId, name: details.name, address: details.formatted_address, rating, user_ratings_total, price_level,
        maps_url: mapsUrl,
        reservable: typeof details.reservable === 'boolean' ? details.reservable : null,
        serves: SERVES.filter((k) => details[`serves_${k}`] === true),
        takeout: details.takeout ?? null,
        delivery: details.delivery ?? null,
        editorial_summary: details.editorial_summary?.overview || null,
      },
      analysis,
      reviews
    };
    analysisCache.set(placeId, { at: Date.now(), body });
    res.json(body);
  } catch (err) {
    sendError(res, err, 'Yorumlar alınırken sunucu hatası oluştu.');
  }
});

// --- ARAYÜZ ---
// Üretimde derlenmiş istemci (client/dist) aynı adresten sunulur: tek servis, CORS gerekmez.
// Geliştirirken Parcel de dist'e yazdığı için sadece NODE_ENV=production ya da CLIENT_DIST ile açılır.
const CLIENT_DIST = process.env.CLIENT_DIST || path.join(__dirname, '..', 'client', 'dist');
const serveClient = process.env.NODE_ENV === 'production' || Boolean(process.env.CLIENT_DIST);
if (serveClient && fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY' });
    next();
  });
  // Dosya adları içerik özetli (Parcel): uzun önbellek; index.html her seferinde yeniden
  app.use(express.static(CLIENT_DIST, {
    index: false,
    setHeaders: (res, file) => {
      if (/\.[0-9a-f]{8}\.\w+$/.test(file)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
    },
  }));
  app.get(/^\/(?!api\/).*/, (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

// Testler uygulamayı port açmadan kullanır
if (require.main === module) {
  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => console.log('Server listening on http://localhost:' + PORT));
}

module.exports = app;
