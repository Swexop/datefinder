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
  cinema: 'entertainment.cinema',
  theater: 'entertainment.culture.theatre',
  patisserie:
    'commercial.food_and_drink.bakery,commercial.food_and_drink.confectionery,catering.cafe.dessert,catering.cafe.cake',
  scenic: 'tourism.attraction.viewpoint,leisure.park',
  romantic: 'catering.restaurant,catering.cafe,catering.bar',
  viewpoint: 'tourism.attraction.viewpoint',
};

async function geoapifyPlaces(origin, category, radius = RADIUS_M) {
  const res = await axios.get('https://api.geoapify.com/v2/places', {
    params: {
      categories: GEOAPIFY_CATEGORIES[category] || GEOAPIFY_CATEGORIES.cafe,
      filter: `circle:${origin.lng},${origin.lat},${radius}`,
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
  cinema: ['["amenity"="cinema"]["name"]'],
  theater: ['["amenity"="theatre"]["name"]'],
  patisserie: ['["shop"~"^(pastry|bakery|confectionery)$"]["name"]', '["cuisine"~"dessert|cake|baklava"]["name"]'],
  scenic: ['["tourism"="viewpoint"]', '["leisure"="park"]["name"]'],
  romantic: ['["amenity"~"^(restaurant|cafe|bar)$"]["name"]'],
  viewpoint: ['["tourism"="viewpoint"]'],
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

async function overpassPlaces(origin, category, radius = RADIUS_M) {
  const filters = OVERPASS_FILTERS[category] || OVERPASS_FILTERS.cafe;
  const around = `(around:${radius},${origin.lat},${origin.lng})`;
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

// ---------------------------------------------------------------- Sonuç kalitesi
// OSM etiketleri gevşek: kokoreççiler "kafe", ekmek fırınları "pastane", halı dükkânları "müze"
// olarak işaretlenmiş olabiliyor. Her kategori için açıkça yanlış olanları ayıklar.

const lower = (s) => (s || '').toLocaleLowerCase('tr-TR');
// Kiril, Arap, Japon/Çin harfli adlar genelde turistlerin eklediği kopya ya da anlamsız kayıtlar.
const FOREIGN_SCRIPT = /[\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF]/;

const MEAL_WORDS = /kokoreç|kokorec|dürüm|durum|balık|balik|fish|kebap|kebab|köfte|kofte|mantı|manti|döner|doner|lahmacun|pide|çorba|corba|iskender|künefe|kunefe/;
const MEAL_CUISINE = /kebab|kokore|fish|seafood|burger|chicken|pizza|lahmacun|pide|soup/;
const SWEET_WORDS = /pastane|patisserie|pâtisserie|pasta|tatlı|tatli|baklava|profiterol|ekler|çikolata|cikolata|chocolat|waffle|donut|doughnut|cookie|croissant|kurabiye|muhallebi|güllüoğlu|gulluoglu|künefe|kunefe/;
const BREAD_WORDS = /fırın|firin|ekmek|simit|börek|borek|pide|lahmacun|yufka|unlu mamul|bread/;
const NOT_A_SWEET_SHOP = /kuruyemi|pazar|bazaar|store|candy|turkish delight|lokum/;
const NOT_A_MUSEUM = /rug|kilim|carpet|halı|bazaar|çarşı|carsi|kapali carsi|pasta|restaurant|restoran/;
const CHAINS = /starbucks|espressolab|kahve dünyası|kahve dunyasi|mado|simit sarayı|simit sarayi|caribou|costa|tchibo|gloria jean|caffè nero|caffe nero|burger king|mcdonald|kfc|popeyes|domino|pizza hut|little caesars|walter's|arbys|arby's/;
const STREET_FOOD = /kokoreç|kokorec|dürüm|durum|wrap|döner|doner|kebap|kebab|lahmacun|pide|çorba|corba|iskender|köfte|kofte|balık ekmek|balik ekmek|burger|tantuni|midye/;
const STREET_FOOD_CUISINE = /kebab|kokore|burger|chicken|pizza|fast_food|sandwich|soup/;
const ROMANTIC_CUISINE = /fine_dining|mediterranean|italian|french|seafood|fish|greek|wine|tapas/;
const ROMANTIC_WORDS = /meyhane|şarap|sarap|wine|teras|terrace|roof|bistro|balık|balik|fish|garden|bahçe|bahce|jazz|deniz|sea/;
const NOT_A_SCENIC_PARK = /çocuk|cocuk|oyun|playground|spor|belediye|merkezi/;

function fitsCategory(category, tags) {
  const name = lower(tags.name);
  const cuisine = lower(tags.cuisine);
  if (tags.name && FOREIGN_SCRIPT.test(tags.name)) return false;

  switch (category) {
    case 'cafe':
      if (MEAL_WORDS.test(name) || BREAD_WORDS.test(name)) return false;
      return /coffee_shop|cafe|cake|dessert/.test(cuisine) || !MEAL_CUISINE.test(cuisine);
    case 'patisserie': {
      if (NOT_A_SWEET_SHOP.test(name)) return false;
      const sweet = SWEET_WORDS.test(name) || /cake|dessert|pastry|baklava/.test(cuisine);
      if (BREAD_WORDS.test(name) && !sweet) return false;
      if (tags.shop === 'pastry' || tags.shop === 'confectionery' || tags.amenity === 'cafe') return true;
      return sweet; // shop=bakery: sadece tatlı/pasta satan fırınlar
    }
    case 'museum':
      if (tags.amenity === 'restaurant' || tags.amenity === 'cafe') return false;
      if (tags.shop && tags.shop !== 'art') return false;
      return !NOT_A_MUSEUM.test(name);
    case 'romantic': {
      // Seyir noktaları ayrı sorguyla gelir. Yeme-içme yerlerinde zincirler ve ayaküstü yerler elenir;
      // kalanlardan romantik bir işareti olanlar seçilir: açık hava, deniz ürünleri, meyhane, teras…
      if (tags.tourism === 'viewpoint') return true;
      if (tags.shop || tags.brand || tags['brand:wikidata'] || CHAINS.test(name)) return false;
      if (STREET_FOOD.test(name) || STREET_FOOD_CUISINE.test(cuisine) || BREAD_WORDS.test(name)) return false;
      return (
        tags.outdoor_seating === 'yes' ||
        ROMANTIC_CUISINE.test(cuisine) ||
        ROMANTIC_WORDS.test(name)
      );
    }
    case 'scenic':
      if (tags.leisure === 'park' || tags.leisure === 'garden') return Boolean(tags.name) && !NOT_A_SCENIC_PARK.test(name);
      return true;
    default:
      return true;
  }
}

// Aynı yer iki kez girilmiş olabiliyor (ör. iki "Masumiyet Müzesi"); 150 m içinde aynı ad ya da
// iki isimsiz seyir noktası varsa yakın olanı kalır. Liste uzaklığa göre sıralı gelmeli.
function dedupe(places) {
  const kept = [];
  for (const p of places) {
    const key = p.hasName ? lower(p.name) : `isimsiz-${p.kind}`;
    const dup = kept.some(
      (k) => (k.hasName ? lower(k.name) : `isimsiz-${k.kind}`) === key && distanceMeters(k.geometry.location, p.geometry.location) < 150
    );
    if (!dup) kept.push(p);
  }
  return kept;
}

// ---------------------------------------------------------------- Ortak

const FALLBACK_NAMES = { viewpoint: 'Seyir noktası', park: 'Park' };

// Sadece http(s) bağlantıları; şemasız "ornek.com" yazılmışsa https eklenir.
function safeUrl(value) {
  const text = String(value || '').trim().split(';')[0].trim();
  if (!text) return null;
  const url = /^https?:\/\//i.test(text) ? text : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(text) ? `https://${text}` : null;
  try {
    return url && ['http:', 'https:'].includes(new URL(url).protocol) ? url : null;
  } catch {
    return null;
  }
}

// Telefon: rakam, boşluk, +, -, parantez dışında bir şey varsa gösterilmez
function safePhone(value) {
  const text = String(value || '').split(';')[0].trim();
  return /^\+?[\d\s()-]{7,20}$/.test(text) ? text : null;
}

// OSM reservation etiketi: yes | no | required | recommended
const RESERVATION = new Set(['yes', 'no', 'required', 'recommended']);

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
    website: safeUrl(tags.website || tags['contact:website']),
    menu_url: safeUrl(tags['website:menu'] || tags['menu:url'] || tags['url:menu'] || tags['contact:menu']),
    phone: safePhone(tags.phone || tags['contact:phone']),
    reservation: RESERVATION.has(tags.reservation) ? tags.reservation : null,
    cuisine: tags.cuisine ? String(tags.cuisine).split(';').map((c) => c.trim()).filter(Boolean).slice(0, 3) : [],
    outdoor_seating: tags.outdoor_seating === 'yes',
    kind: kind || tags.amenity || null,
    hasName: Boolean(tags.name),
    osm_url: item.osmType && item.osmId ? `https://www.openstreetmap.org/${item.osmType}/${item.osmId}` : null,
  };
}

// Az sonuç çıkarsa (ör. Kadıköy'de müze) arama alanı bir kez genişletilir.
const WIDE_RADIUS_M = 3000;
const ENOUGH_RESULTS = 8;

async function findPlaces(origin, category, radius) {
  const items = await cached(`places:${backend()}:${origin.lat},${origin.lng}:${category}:${radius}`, () =>
    GEOAPIFY_KEY ? geoapifyPlaces(origin, category, radius) : overpassPlaces(origin, category, radius)
  );

  // İsimsiz kafe/restoran işe yaramaz; isimsiz seyir noktası ise yine de gidilebilecek bir yer.
  let results = items
    .filter((item) => fitsCategory(category, item.tags))
    .map((item) => toPlace(origin, item))
    .filter((p) => p && (p.hasName || p.kind === 'viewpoint'));
  results.sort((a, b) => a.distance_m - b.distance_m);
  return dedupe(results);
}

// "Romantik": açık havada oturulabilen kafe/restoranlar ve seyir noktaları ayrı ayrı aranıp birleştirilir;
// tek sorguda en yakın 60 sonucu restoranlar doldurup seyir noktalarını dışarıda bırakıyordu.
async function findCategory(origin, category, radius) {
  if (category !== 'romantic') return findPlaces(origin, category, radius);
  const [dining, views] = await Promise.all([
    findPlaces(origin, 'romantic', radius),
    findPlaces(origin, 'viewpoint', radius),
  ]);
  // Seyir noktaları listeyi doldurmasın: en yakın 6 tanesi yeter.
  return dedupe([...dining, ...views.slice(0, 6)].sort((a, b) => a.distance_m - b.distance_m));
}

async function searchPlaces(location, category) {
  const origin = await geocode(location);
  let results = await findCategory(origin, category, RADIUS_M);
  if (results.length < ENOUGH_RESULTS) results = await findCategory(origin, category, WIDE_RADIUS_M);
  return { origin, results: results.slice(0, MAX_RESULTS) };
}

module.exports = { searchPlaces, geocode, backend };
