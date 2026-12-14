// Google Maps Platform: puan, yorum sayısı ve yorumlar burada. Faturalandırma hesabı gerekir.
const axios = require('axios');
const { distanceMeters, ProviderError } = require('./geo');
const quota = require('./googleQuota');

const KEY = process.env.GOOGLE_API_KEY;

const CATEGORY_QUERY = {
  cafe: { type: 'cafe' },
  restaurant: { type: 'restaurant' },
  bar: { type: 'bar' },
  museum: { type: 'museum' },
  patisserie: { keyword: 'patisserie|bakery|dessert' },
  scenic: { keyword: 'view|seaside|panorama|lookout' },
  romantic: { keyword: 'romantic|cozy|intimate' },
};

function isConfigured() {
  return Boolean(KEY);
}

// Google'ın durum kodlarını kullanıcıya anlaşılır hataya çevirir.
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

async function searchPlaces(location, category) {
  if (!KEY) throw new ProviderError('GOOGLE_API_KEY ayarlı değil.', { code: 'GOOGLE_UNAVAILABLE', status: 500 });

  // Bir arama = 1 Geocoding + 1 Nearby Search isteği; ikisinde de yer yoksa hiç istek atılmaz.
  await quota.reserve(['geocode', 'places']);
  const origin = await geocode(location);
  const { type, keyword } = CATEGORY_QUERY[category] || {};
  const res = await axios.get('https://maps.googleapis.com/maps/api/place/nearbysearch/json', {
    params: { key: KEY, location: `${origin.lat},${origin.lng}`, radius: 3000, type, keyword, language: 'tr' },
  });
  checkStatus(res.data, 'mekân araması');

  const results = (res.data.results || []).map((p) => ({
    source: 'google',
    place_id: p.place_id,
    name: p.name,
    address: p.vicinity,
    rating: p.rating || 0,
    user_ratings_total: p.user_ratings_total || 0,
    price_level: p.price_level,
    geometry: p.geometry,
    distance_m: distanceMeters(origin, p.geometry.location),
    opening_hours: p.opening_hours || null,
  }));

  return { origin, results: results.slice(0, 20) };
}

async function getPlaceDetails(placeId) {
  await quota.reserve(['places']);
  // Rezervasyon ve "neler servis ediliyor" alanları yorumlarla aynı (Atmosphere) veri grubunda,
  // url (Google Maps sayfası) temel veride: ek ücret yok. Web sitesi ve telefon ayrı ücretli
  // Contact Data grubunda olduğu için istenmez; Maps sayfasında menüyle birlikte görünür.
  const fields = [
    'price_level', 'rating', 'user_ratings_total', 'reviews', 'formatted_address', 'name', 'url',
    'reservable', 'takeout', 'delivery', 'editorial_summary',
    'serves_breakfast', 'serves_brunch', 'serves_lunch', 'serves_dinner',
    'serves_beer', 'serves_wine', 'serves_vegetarian_food',
  ].join(',');
  const res = await axios.get('https://maps.googleapis.com/maps/api/place/details/json', {
    params: { place_id: placeId, key: KEY, fields, language: 'tr' },
  });
  checkStatus(res.data, 'mekân detayı');
  return res.data.result || {};
}

module.exports = { isConfigured, searchPlaces, getPlaceDetails };
