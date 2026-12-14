const express = require('express');
const axios = require('axios');
const cors = require('cors');
const fs = require('fs-extra');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
// Sadece kendi istemcimizin (Parcel varsayılanı: 1234) istek atmasına izin ver.
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:1234,http://127.0.0.1:1234')
  .split(',')
  .map((o) => o.trim());

app.use(cors({ origin: CLIENT_ORIGINS }));
app.use(express.json({ limit: '100kb' }));

const KEY = process.env.GOOGLE_API_KEY;
const OPENAI_KEY = process.env.OPENAI_KEY;

if (!KEY) console.warn('WARNING: GOOGLE_API_KEY not set — some endpoints will fail');
if (!OPENAI_KEY) console.warn('WARNING: OPENAI_KEY not set — AI features will fail');

const ROUTES_FILE = path.join(__dirname, 'data', 'routes.json');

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

// Helper: Geocode
async function geocode(location) {
  const res = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
    params: { address: location, key: KEY },
  });
  if (!res.data.results || res.data.status !== 'OK') {
    throw new Error(`Geocode başarısız: ${res.data.status} ${res.data.error_message || ''}`.trim());
  }
  return res.data.results[0].geometry.location;
}

// Helper: Nearby search
async function nearbySearch(lat, lng, keyword, type, radius = 3000) {
  const res = await axios.get('https://maps.googleapis.com/maps/api/place/nearbysearch/json', {
    params: { key: KEY, location: `${lat},${lng}`, radius, type, keyword, language: 'tr' },
  });
  return res.data.results || [];
}

// --- SEARCH ---
app.post("/api/search", async (req, res) => {
  try {
    const { location, category, minRating = 0, minReviews = 0 } = req.body;
    if (!location) return res.status(400).json({ error: "location gerekli" });
    if (!KEY) return res.status(500).json({ error: "GOOGLE_API_KEY eksik" });

    const { lat, lng } = await geocode(location);

    const mapping = {
      cafe: { type: "cafe" },
      restaurant: { type: "restaurant" },
      bar: { type: "bar" },
      museum: { type: "museum" },
      patisserie: { keyword: "patisserie|bakery|dessert" },
      scenic: { keyword: "view|seaside|panorama|lookout" },
      romantic: { keyword: "romantic|cozy|intimate" },
    };
    const mapEntry = mapping[category] || {};
    const placesRaw = await nearbySearch(lat, lng, mapEntry.keyword, mapEntry.type);

    const places = placesRaw.map((p) => ({
      place_id: p.place_id,
      name: p.name,
      address: p.vicinity,
      rating: p.rating || 0,
      user_ratings_total: p.user_ratings_total || 0,
      geometry: p.geometry,
      opening_hours: p.opening_hours || null,
    }));

    const filtered = places
      .filter(p => p.rating >= minRating && p.user_ratings_total >= minReviews)
      .sort((a, b) => (b.rating || 0) - (a.rating || 0));

    res.json({ origin: { lat, lng }, results: filtered.slice(0, 20) });
  } catch (err) {
    console.error(err.message || err);
    res.status(500).json({ error: err.message || "server error" });
  }
});

// --- SAVE ROUTE ---
app.post('/api/save-route', async (req, res) => {
  try {
    const { routeName, stops, notes } = req.body || {};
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

// --- PLACE ANALYZE (Fiyat ve Yapay Zeka Yorum Analizi) ---
async function getPlaceDetails(placeId) {
  const fields = [
    'price_level',
    'rating',
    'user_ratings_total',
    'reviews',
    'website',
    'formatted_address',
    'name',
    'geometry',
  ].join(',');

  const res = await axios.get('https://maps.googleapis.com/maps/api/place/details/json', {
    params: { place_id: placeId, key: KEY, fields, language: 'tr' },
  });

  if (!res.data || res.data.status !== 'OK') throw new Error('Google Place Details failed');
  return res.data.result || {};
}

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

    const details = await getPlaceDetails(placeId);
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

    const body = {
      success: true,
      place: { place_id: placeId, name: details.name, address: details.formatted_address, rating, user_ratings_total, price_level },
      analysis,
      reviews
    };
    analysisCache.set(placeId, { at: Date.now(), body });
    res.json(body);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message || 'server error' });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log('Server listening on http://localhost:' + PORT));
