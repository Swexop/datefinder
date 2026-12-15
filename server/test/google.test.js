// Places API (New) yanıtlarının uygulamanın biçimine çevrilmesi. Ağa çıkılmaz: axios taklit edilir.
const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');

process.env.GOOGLE_API_KEY = 'test-anahtari';
const quota = require('../providers/googleQuota');
quota.reserve = async () => {};
const google = require('../providers/google');

const calls = [];
const weekdays = [1, 2, 3, 4, 5].map((d) => ({ open: { day: d, hour: 8, minute: 0 }, close: { day: d, hour: 23, minute: 30 } }));

axios.get = async (url, cfg) => {
  calls.push({ method: 'GET', url, mask: cfg.headers?.['X-Goog-FieldMask'] });
  if (url.includes('geocode')) {
    return { data: { status: 'OK', results: [{ formatted_address: 'Moda, Kadıköy, İstanbul, Türkiye', geometry: { location: { lat: 40.983, lng: 29.027 } } }] } };
  }
  return {
    data: {
      displayName: { text: 'Kafe X' }, formattedAddress: 'Moda Cd. 1', rating: 4.6, userRatingCount: 812,
      priceLevel: 'PRICE_LEVEL_EXPENSIVE', googleMapsUri: 'https://maps.google.com/?cid=123', reservable: true,
      servesWine: true, editorialSummary: { text: 'Deniz manzaralı.' },
      reviews: [{ authorAttribution: { displayName: 'Ayşe' }, rating: 5, text: { text: 'Harika' }, publishTime: '2026-11-02T10:00:00Z' }],
    },
  };
};
axios.post = async (url, body) => {
  calls.push({ method: 'POST', url, body });
  return {
    data: {
      places: [
        {
          id: 'ChIJabcdefghij1', displayName: { text: 'Kafe X' }, shortFormattedAddress: 'Moda Cd. 1',
          location: { latitude: 40.984, longitude: 29.026 }, rating: 4.6, userRatingCount: 812, priceLevel: 'PRICE_LEVEL_MODERATE',
          currentOpeningHours: { openNow: true }, googleMapsUri: 'javascript:alert(1)',
          regularOpeningHours: { periods: [...weekdays, { open: { day: 6, hour: 10, minute: 0 }, close: { day: 0, hour: 2, minute: 0 } }] },
        },
        { id: 'ChIJcokuzaktaki1', displayName: { text: 'Uzak' }, location: { latitude: 41.1, longitude: 29.1 } },
      ],
    },
  };
};

test('arama sonuçları eski biçime çevrilir', async () => {
  const { origin, results } = await google.searchPlaces('Moda', 'cafe');
  assert.equal(origin.label, 'Moda, Kadıköy, İstanbul');
  assert.equal(results.length, 1, 'semtten çok uzaktaki mekân atılır');
  const [p] = results;
  assert.equal(p.place_id, 'ChIJabcdefghij1');
  assert.equal(p.price_level, 2);
  assert.deepEqual(p.opening_hours, { open_now: true });
  assert.equal(p.opening_hours_text, 'Mo 08:00-23:30; Tu 08:00-23:30; We 08:00-23:30; Th 08:00-23:30; Fr 08:00-23:30; Sa 10:00-02:00; Su off');
  assert.equal(p.maps_url, null, 'http(s) dışı link alınmaz');
  const post = calls.find((c) => c.method === 'POST');
  assert.match(post.url, /places:searchNearby$/);
  assert.deepEqual(post.body.includedTypes, ['cafe', 'coffee_shop']);
});

test('türü olmayan kategori Text Search ile aranır', async () => {
  calls.length = 0;
  await google.searchPlaces('Moda', 'romantic');
  const post = calls.find((c) => c.method === 'POST');
  assert.match(post.url, /places:searchText$/);
  assert.equal(post.body.textQuery, 'romantik restoran');
});

test('mekân detayı eski Place Details biçiminde', async () => {
  const d = await google.getPlaceDetails('ChIJabcdefghij1');
  assert.equal(d.name, 'Kafe X');
  assert.equal(d.price_level, 3);
  assert.equal(d.url, 'https://maps.google.com/?cid=123');
  assert.equal(d.reservable, true);
  assert.equal(d.serves_wine, true);
  assert.equal(d.editorial_summary.overview, 'Deniz manzaralı.');
  assert.deepEqual(d.reviews[0], { author_name: 'Ayşe', rating: 5, text: 'Harika', time: Date.parse('2026-11-02T10:00:00Z') / 1000 });
  await assert.rejects(google.getPlaceDetails('../../hack'), /Geçersiz/);
});

test('açılış saatlerinin özel durumları', () => {
  assert.equal(google.periodsToOsm([{ open: { day: 0, hour: 0, minute: 0 } }]), '24/7');
  assert.equal(google.periodsToOsm([]), 'off');
  assert.equal(google.periodsToOsm(undefined), null);
});

test('Places API (New) kapalıysa anlaşılır hata', async () => {
  axios.post = async () => {
    const err = new Error('403');
    err.response = { status: 403, data: { error: { status: 'PERMISSION_DENIED', message: 'Places API (New) has not been used in project 1 before or it is disabled.', details: [{ reason: 'SERVICE_DISABLED' }] } } };
    throw err;
  };
  await assert.rejects(google.searchPlaces('Moda', 'cafe'), (err) => err.code === 'GOOGLE_UNAVAILABLE' && /Places API \(New\)/.test(err.message));
});
