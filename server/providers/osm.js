// OpenStreetMap verisiyle ücretsiz arama. Puan ve yorum yok.
//
// İki yol var:
//  1. GEOAPIFY_KEY ayarlıysa Geoapify (OSM verisi, ücretsiz planda günde 3.000 istek, kart istemez).
//  2. Yoksa kamuya açık Nominatim (konum) + Overpass (mekânlar). Ücretsiz ama Overpass sunucuları
//     sık sık yoğun oluyor ya da bazı ağları engelliyor.
//
// Kullanım kuralları gereği istekler önbelleğe alınıyor ve uygulama kendini User-Agent ile tanıtıyor.
// Veriler © OpenStreetMap katkıcıları (ODbL); arayüzde atıf gösteriliyor.
const axios = require('axios');
const { distanceMeters, ProviderError } = require('./geo');

const GEOAPIFY_KEY = process.env.GEOAPIFY_KEY;
const USER_AGENT = 'DateFinder/0.2 (kisisel proje)';
const RADIUS_M = 1500;
const MAX_RESULTS = 20;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // mekânlar sık değişmiyor

// Aynı isimli yerlerde (ör. Karaköy köyü / İstanbul Karaköy) İstanbul öne çıksın.
// Başka şehir yazılınca yine bulunur; bu sadece sıralamayı etkiler.
const HOME = { lat: 41.0082, lng: 28.9784 };
const HOME_VIEWBOX = '28.4,41.35,29.6,40.8';
const HOME_RADIUS_M = 80000;

const cache = new Map(); // anahtar -> { at, value }
async function cached(key, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  return value;
}

function backend() {
  return GEOAPIFY_KEY ? 'geoapify' : 'overpass';
}

function shortLabel(parts) {
  return parts.filter(Boolean).slice(0, 3).join(', ');
}

function notFound(location) {
  return new ProviderError(`"${location}" bulunamadı. Semti farklı yazmayı dene.`, { status: 404 });
}

// ---------------------------------------------------------------- Konum

async function geoapifyGeocode(text) {
  const res = await axios.get('https://api.geoapify.com/v1/geocode/search', {
    params: {
      text,
      lang: 'tr',
      limit: 5,
      format: 'json',
      bias: `proximity:${HOME.lng},${HOME.lat}`,
      apiKey: GEOAPIFY_KEY,
    },
    timeout: 15000,
  });
  return res.data?.results || [];
}

async function geocode(location) {
  return cached(`geo:${backend()}:${location.toLocaleLowerCase('tr-TR')}`, async () => {
    if (GEOAPIFY_KEY) {
      const nearHome = (c) => distanceMeters(HOME, { lat: c.lat, lng: c.lon }) < HOME_RADIUS_M;
      let candidates = await geoapifyGeocode(location);
      if (!candidates.length) throw notFound(location);

      // Geoapify'ın yakınlık tercihi zayıf: "Karaköy" için önce Anadolu'daki köyleri getiriyor.
      // Şehir yazılmadıysa (virgül yok) ve İstanbul çevresinde aday yoksa ", İstanbul" ekleyip bir kez daha dene.
      if (!candidates.some(nearHome) && !location.includes(',')) {
        const retry = await geoapifyGeocode(`${location}, İstanbul`);
        if (retry.some(nearHome)) candidates = retry;
      }

      const best = candidates.find(nearHome) || candidates[0];
      return { lat: best.lat, lng: best.lon, label: shortLabel(cleanAddress(best.formatted).split(', ')) };
    }

    const res = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: {
        q: location,
        format: 'jsonv2',
        limit: 1,
        'accept-language': 'tr',
        viewbox: HOME_VIEWBOX,
        bounded: 0,
      },
      headers: { 'User-Agent': USER_AGENT },
      timeout: 15000,
    });
    const first = res.data?.[0];
    if (!first) throw notFound(location);
    return { lat: Number(first.lat), lng: Number(first.lon), label: shortLabel(first.display_name.split(', ')) };
  });
}

// ---------------------------------------------------------------- Geoapify

// "Romantik" için OSM'de bir kategori yok: seyir noktaları ve açık havada oturulabilen kafe/restoranlar.
const GEOAPIFY_CATEGORIES = {
  cafe: 'catering.cafe',
  restaurant: 'catering.restaurant',
  bar: 'catering.bar,catering.pub',
  museum: 'entertainment.museum',
  patisserie: 'commercial.food_and_drink.bakery,commercial.food_and_drink.confectionery',
  scenic: 'tourism.attraction.viewpoint,leisure.park',
  romantic: 'catering.restaurant,catering.cafe,tourism.attraction.viewpoint',
};

async function geoapifyPlaces(origin, category) {
  const res = await axios.get('https://api.geoapify.com/v2/places', {
    params: {
      categories: GEOAPIFY_CATEGORIES[category] || GEOAPIFY_CATEGORIES.cafe,
      filter: `circle:${origin.lng},${origin.lat},${RADIUS_M}`,
      bias: `proximity:${origin.lng},${origin.lat}`,
      limit: 60,
      lang: 'tr',
      apiKey: GEOAPIFY_KEY,
    },
    timeout: 20000,
  });

  return (res.data?.features || []).map((f) => {
    const p = f.properties || {};
    const raw = p.datasource?.raw || {};
    return {
      osmType: raw.osm_type ? { n: 'node', w: 'way', r: 'relation' }[raw.osm_type] : null,
      osmId: raw.osm_id,
      id: p.place_id,
      tags: { ...raw, name: p.name || raw.name },
      lat: p.lat,
      lng: p.lon,
      address: cleanAddress(p.address_line2 || p.formatted || ''),
    };
  });
}

// ---------------------------------------------------------------- Overpass

const OVERPASS_FILTERS = {
  cafe: ['["amenity"="cafe"]["name"]'],
  restaurant: ['["amenity"="restaurant"]["name"]'],
  bar: ['["amenity"~"^(bar|pub)$"]["name"]'],
  museum: ['["tourism"~"^(museum|gallery)$"]["name"]'],
  patisserie: ['["shop"~"^(pastry|bakery|confectionery)$"]["name"]', '["cuisine"~"dessert|cake|baklava"]["name"]'],
  scenic: ['["tourism"="viewpoint"]', '["leisure"="park"]["name"]'],
  romantic: ['["amenity"~"^(restaurant|cafe)$"]["outdoor_seating"="yes"]["name"]', '["tourism"="viewpoint"]'],
};

// Sunucular sık sık yoğun oluyor; sırayla ve birkaç tur denenir.
const OVERPASS_ENDPOINTS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
const OVERPASS_ROUNDS = 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runOverpass(query) {
  for (let round = 1; round <= OVERPASS_ROUNDS; round++) {
    for (const url of OVERPASS_ENDPOINTS) {
      try {
        const res = await axios.post(url, `data=${encodeURIComponent(query)}`, {
          headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
          timeout: 15000,
          responseType: 'json',
        });
        // Hata durumunda bazı sunucular 200 ile HTML ya da "remark" alanlı JSON döndürüyor.
        if (Array.isArray(res.data?.elements) && !res.data.remark) return res.data.elements;
        console.error(`Overpass ${url}: geçersiz yanıt`);
      } catch (err) {
        console.error(`Overpass ${url}: ${err.response?.status || err.message}`);
      }
    }
    if (round < OVERPASS_ROUNDS) await sleep(2000);
  }
  throw new ProviderError(
    'Ücretsiz OpenStreetMap sunucuları şu an yanıt vermiyor. Güvenilir arama için server/.env dosyasına ücretsiz bir GEOAPIFY_KEY ekle.',
    { code: 'OSM_UNAVAILABLE' }
  );
}

async function overpassPlaces(origin, category) {
  const filters = OVERPASS_FILTERS[category] || OVERPASS_FILTERS.cafe;
  const around = `(around:${RADIUS_M},${origin.lat},${origin.lng})`;
  const query = `[out:json][timeout:25];(${filters.map((f) => `nwr${around}${f};`).join('')});out center 80;`;
  const elements = await runOverpass(query);

  return elements.map((el) => ({
    osmType: el.type,
    osmId: el.id,
    id: `${el.type}-${el.id}`,
    tags: el.tags || {},
    lat: el.lat ?? el.center?.lat,
    lng: el.lon ?? el.center?.lon,
    address: buildAddress(el.tags || {}),
  }));
}

// "Moda Mektebi Sokağı 1, 34790 Kadıköy, Türkiye" -> "Moda Mektebi Sokağı 1, Kadıköy"
function cleanAddress(text) {
  return text
    .split(', ')
    .filter((part) => part !== 'Türkiye')
    .map((part) => part.replace(/^\d{5}\s+/, ''))
    .filter((part) => part && !/^\d{5}$/.test(part))
    .join(', ');
}

function buildAddress(tags) {
  const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' No:');
  const area = tags['addr:neighbourhood'] || tags['addr:suburb'] || tags['addr:district'];
  return [area, street].filter(Boolean).join(', ');
}

// ---------------------------------------------------------------- Ortak

const FALLBACK_NAMES = { viewpoint: 'Seyir noktası', park: 'Park' };

function toPlace(origin, item) {
  const { tags } = item;
  if (item.lat == null || item.lng == null) return null;
  const kind = tags.tourism || tags.leisure;
  return {
    source: 'osm',
    place_id: `osm-${item.id}`,
    name: tags.name || FALLBACK_NAMES[kind] || 'İsimsiz mekân',
    address: item.address,
    geometry: { location: { lat: item.lat, lng: item.lng } },
    distance_m: distanceMeters(origin, { lat: item.lat, lng: item.lng }),
    opening_hours_text: tags.opening_hours || null,
    website: tags.website || tags['contact:website'] || null,
    outdoor_seating: tags.outdoor_seating === 'yes',
    kind: kind || tags.amenity || null,
    hasName: Boolean(tags.name),
    osm_url: item.osmType && item.osmId ? `https://www.openstreetmap.org/${item.osmType}/${item.osmId}` : null,
  };
}

async function searchPlaces(location, category) {
  const origin = await geocode(location);
  const items = await cached(`places:${backend()}:${origin.lat},${origin.lng}:${category}`, () =>
    GEOAPIFY_KEY ? geoapifyPlaces(origin, category) : overpassPlaces(origin, category)
  );

  // İsimsiz kafe/restoran işe yaramaz; isimsiz seyir noktası ve park ise yine de gidilebilecek yerler.
  let results = items
    .map((item) => toPlace(origin, item))
    .filter((p) => p && (p.hasName || p.kind === 'viewpoint' || p.kind === 'park'));
  if (category === 'romantic') {
    // Geoapify tüm kafe/restoranları döndürür; açık havada oturma alanı olanlar ve seyir noktaları kalsın.
    results = results.filter((p) => p.outdoor_seating || p.kind === 'viewpoint');
  }
  results.sort((a, b) => a.distance_m - b.distance_m);

  return { origin, results: results.slice(0, MAX_RESULTS) };
}

module.exports = { searchPlaces, geocode, backend };
