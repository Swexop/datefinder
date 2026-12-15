// Google Maps Platform: puan, yorum sayısı ve yorumlar burada. Faturalandırma hesabı gerekir.
// Mekân araması ve detayı Places API (New) ile yapılır (eski Places API yeni projelerde açılamıyor).
// Konum araması Geocoding API ile. Çıktı, uygulamanın geri kalanı değişmesin diye eski biçimde.
const axios = require('axios');
const { distanceMeters, ProviderError } = require('./geo');
const quota = require('./googleQuota');

const KEY = process.env.GOOGLE_API_KEY;
const PLACES = 'https://places.googleapis.com/v1';
const RADIUS_M = 3000;

// Türü olan kategoriler Nearby Search ile; türü olmayanlar Text Search ile aranır.
const CATEGORY_QUERY = {
  cafe: { types: ['cafe', 'coffee_shop'] },
  restaurant: { types: ['restaurant'] },
  bar: { types: ['bar', 'wine_bar', 'pub'] },
  museum: { types: ['museum', 'art_gallery'] },
  cinema: { types: ['movie_theater'] },
  theater: { types: ['performing_arts_theater'] },
  patisserie: { text: 'pastane tatlıcı' },
  scenic: { text: 'manzaralı kafe restoran seyir terası' },
  romantic: { text: 'romantik restoran' },
};

// Sadece ekranda kullanılan alanlar istenir: Google alan başına ücretlendirir.
const SEARCH_FIELDS = [
  'id', 'displayName', 'shortFormattedAddress', 'location', 'rating', 'userRatingCount', 'priceLevel',
  'currentOpeningHours.openNow', 'regularOpeningHours.periods', 'googleMapsUri',
].map((f) => `places.${f}`).join(',');

// Yorumlar, rezervasyon ve "neler servis ediliyor" aynı (Enterprise + Atmosphere) veri grubunda.
const DETAIL_FIELDS = [
  'id', 'displayName', 'formattedAddress', 'rating', 'userRatingCount', 'priceLevel', 'googleMapsUri',
  'reviews', 'reservable', 'takeout', 'delivery', 'editorialSummary',
  'servesBreakfast', 'servesBrunch', 'servesLunch', 'servesDinner', 'servesBeer', 'servesWine', 'servesVegetarianFood',
].join(',');

const PRICE_LEVEL = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

function isConfigured() {
  return Boolean(KEY);
}

// Geocoding API'nin durum kodlarını kullanıcıya anlaşılır hataya çevirir.
function checkStatus(data, what) {
  if (data.status === 'OK' || data.status === 'ZERO_RESULTS') return;
  console.error(`Google ${what}: ${data.status} ${data.error_message || ''}`);
  if (data.status === 'REQUEST_DENIED') {
    throw new ProviderError(
      'Google isteği reddetti. Google Cloud projesinde faturalandırma kapalı ya da API anahtarı geçersiz.',
      { code: 'GOOGLE_UNAVAILABLE' }
    );
  }
  if (data.status === 'OVER_QUERY_LIMIT') {
    throw new ProviderError('Google kotası doldu. Kota sıfırlanana kadar OpenStreetMap ile arayabilirsin.', {
      code: 'GOOGLE_UNAVAILABLE',
    });
  }
  throw new ProviderError(`Google ${what} başarısız (${data.status}).`);
}

// Places API (New) hataları HTTP durum koduyla gelir.
function placesError(err, what) {
  const status = err.response?.status;
  const e = err.response?.data?.error || {};
  const reason = (e.details || []).map((d) => d.reason).filter(Boolean)[0] || e.status || '';
  console.error(`Google ${what}: ${status || ''} ${reason} ${e.message || err.message}`);
  if (reason === 'SERVICE_DISABLED' || /has not been used|is disabled/i.test(e.message || '')) {
    return new ProviderError(
      'Google Cloud projesinde "Places API (New)" açık değil. Konsolda API Kitaplığı\'ndan etkinleştir.',
      { code: 'GOOGLE_UNAVAILABLE' }
    );
  }
  if (reason === 'BILLING_DISABLED' || /billing/i.test(e.message || '')) {
    return new ProviderError('Google Cloud projesinde faturalandırma kapalı.', { code: 'GOOGLE_UNAVAILABLE' });
  }
  if (status === 401 || status === 403) {
    return new ProviderError('Google isteği reddetti. Projede "Places API (New)" ve faturalandırma açık mı, anahtarın API kısıtlamalarında Places API (New) seçili mi, kontrol et.', {
      code: 'GOOGLE_UNAVAILABLE',
    });
  }
  if (status === 429) {
    return new ProviderError('Google kotası doldu. Kota sıfırlanana kadar OpenStreetMap ile arayabilirsin.', {
      code: 'GOOGLE_UNAVAILABLE',
    });
  }
  return new ProviderError(`Google ${what} başarısız${status ? ` (${status})` : ''}.`);
}

async function placesPost(path, body, fieldMask, what) {
  try {
    const res = await axios.post(`${PLACES}/${path}`, body, {
      headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': fieldMask },
      timeout: 15000,
    });
    return res.data || {};
  } catch (err) {
    throw placesError(err, what);
  }
}

async function geocode(location) {
  const res = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
    params: { address: location, key: KEY, language: 'tr' },
  });
  checkStatus(res.data, 'konum araması');
  const first = res.data.results?.[0];
  if (!first) throw new ProviderError(`"${location}" bulunamadı. Semti farklı yazmayı dene.`, { status: 404 });
  const label = first.formatted_address.split(', ').slice(0, 3).join(', ');
  return { ...first.geometry.location, label }; // { lat, lng, label }
}

// regularOpeningHours.periods -> OpenStreetMap biçimi ("Mo 09:00-23:00; Tu ..."),
// böylece "vardığında açık mı" kontrolü Google mekânlarında da çalışır.
const OSM_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']; // Google: 0 = Pazar
const hhmm = (p) => `${String(p.hour ?? 0).padStart(2, '0')}:${String(p.minute ?? 0).padStart(2, '0')}`;

function periodsToOsm(periods) {
  if (!Array.isArray(periods)) return null;
  if (periods.length === 0) return 'off'; // boş dizi: geçici olarak kapalı
  // Kapanışı olmayan tek dönem: 7/24 açık
  if (periods.length === 1 && !periods[0].close) return '24/7';
  const byDay = OSM_DAYS.map(() => []);
  for (const { open, close } of periods) {
    if (!open || !close || !(open.day >= 0 && open.day <= 6)) return null;
    byDay[open.day].push(`${hhmm(open)}-${hhmm(close)}`);
  }
  // Pazartesiden başlayarak yaz; açık olmayan günler "off"
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order.map((d) => `${OSM_DAYS[d]} ${byDay[d].length ? byDay[d].join(',') : 'off'}`).join('; ');
}

const safeMapsUrl = (u) => (typeof u === 'string' && /^https:\/\/maps\.google\.com\//.test(u) ? u : null);

async function searchPlaces(location, category) {
  if (!KEY) throw new ProviderError('GOOGLE_API_KEY ayarlı değil.', { code: 'GOOGLE_UNAVAILABLE', status: 500 });

  // Bir arama = 1 Geocoding + 1 Places isteği; ikisinde de yer yoksa hiç istek atılmaz.
  await quota.reserve(['geocode', 'places']);
  const origin = await geocode(location);
  const { types, text } = CATEGORY_QUERY[category] || CATEGORY_QUERY.cafe;
  const circle = { center: { latitude: origin.lat, longitude: origin.lng }, radius: RADIUS_M };

  const data = types
    ? await placesPost(
        'places:searchNearby',
        { includedTypes: types, maxResultCount: 20, locationRestriction: { circle }, rankPreference: 'POPULARITY', languageCode: 'tr', regionCode: 'tr' },
        SEARCH_FIELDS,
        'mekân araması'
      )
    : await placesPost(
        'places:searchText',
        { textQuery: text, pageSize: 20, locationBias: { circle }, languageCode: 'tr', regionCode: 'tr' },
        SEARCH_FIELDS,
        'mekân araması'
      );

  const results = (data.places || [])
    .filter((p) => p.id && p.location)
    .map((p) => {
      const point = { lat: p.location.latitude, lng: p.location.longitude };
      const openNow = p.currentOpeningHours?.openNow;
      return {
        source: 'google',
        place_id: p.id,
        name: p.displayName?.text || 'Adsız mekân',
        address: p.shortFormattedAddress || '',
        rating: p.rating || 0,
        user_ratings_total: p.userRatingCount || 0,
        price_level: PRICE_LEVEL[p.priceLevel],
        geometry: { location: point },
        distance_m: distanceMeters(origin, point),
        opening_hours: typeof openNow === 'boolean' ? { open_now: openNow } : null,
        opening_hours_text: periodsToOsm(p.regularOpeningHours?.periods),
        maps_url: safeMapsUrl(p.googleMapsUri),
      };
    })
    // Text Search sadece yakınlığı tercih eder; semtten çok uzaktakileri at
    .filter((p) => p.distance_m <= RADIUS_M * 1.5);

  return { origin, results: results.slice(0, 20) };
}

async function getPlaceDetails(placeId) {
  if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) throw new ProviderError('Geçersiz mekân kimliği.', { status: 400 });
  await quota.reserve(['places']);
  let p;
  try {
    const res = await axios.get(`${PLACES}/places/${encodeURIComponent(placeId)}`, {
      params: { languageCode: 'tr', regionCode: 'tr' },
      headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': DETAIL_FIELDS },
      timeout: 15000,
    });
    p = res.data || {};
  } catch (err) {
    throw placesError(err, 'mekân detayı');
  }
  // Eski Place Details biçimine çevir
  return {
    name: p.displayName?.text,
    formatted_address: p.formattedAddress,
    rating: p.rating,
    user_ratings_total: p.userRatingCount,
    price_level: PRICE_LEVEL[p.priceLevel],
    url: safeMapsUrl(p.googleMapsUri),
    reviews: (p.reviews || []).map((r) => ({
      author_name: r.authorAttribution?.displayName,
      rating: r.rating,
      text: r.text?.text || r.originalText?.text || '',
      time: r.publishTime ? Math.floor(Date.parse(r.publishTime) / 1000) : 0,
    })),
    reservable: p.reservable,
    takeout: p.takeout,
    delivery: p.delivery,
    editorial_summary: p.editorialSummary?.text ? { overview: p.editorialSummary.text } : undefined,
    serves_breakfast: p.servesBreakfast,
    serves_brunch: p.servesBrunch,
    serves_lunch: p.servesLunch,
    serves_dinner: p.servesDinner,
    serves_beer: p.servesBeer,
    serves_wine: p.servesWine,
    serves_vegetarian_food: p.servesVegetarianFood,
  };
}

module.exports = { isConfigured, searchPlaces, getPlaceDetails, periodsToOsm };
