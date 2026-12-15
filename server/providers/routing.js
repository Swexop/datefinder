// İki durak arasındaki yol: yürüyüş, toplu taşıma ya da araba.
//
// Kaynaklar (kullanıcının seçtiği karma düzen):
// - Toplu taşıma hat numaraları ve o saatteki trafikle araba süresi sadece Google Routes API'de var.
//   Google ayarlıysa, Routes API açıksa ve günlük sınır dolmadıysa oradan gelir.
// - Gerisi ücretsiz Geoapify'dan: yürüyüş rotası, trafiksiz araba süresi, yaklaşık toplu taşıma
//   süresi ve varış noktasına yakın otoparklar.
// - Geoapify anahtarı da yoksa kuş uçuşu mesafeden kaba tahmin.
const axios = require('axios');
const { distanceMeters, ProviderError } = require('./geo');
const quota = require('./googleQuota');

const GOOGLE_KEY = process.env.GOOGLE_API_KEY;
const GEOAPIFY_KEY = process.env.GEOAPIFY_KEY;
const MODES = ['walk', 'transit', 'drive'];
// Kuş uçuşu bundan kısa yollarda toplu taşıma hesaplanmaz
const SHORT_TRANSIT_M = 600;

const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const cache = new Map(); // ekleme sırasını korur: ilk anahtar en eskisi

async function cached(key, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = await fn();
  cache.delete(key);
  cache.set(key, { at: Date.now(), value });
  // Süresi dolanları ve sınırı aşan en eskileri at
  for (const [k, v] of cache) {
    if (cache.size <= CACHE_MAX && Date.now() - v.at < CACHE_MS) break;
    cache.delete(k);
  }
  return value;
}

const minutesFromSeconds = (s) => Math.max(1, Math.round(Number(s) / 60));
// Google süreleri "1234s" biçiminde döner
const parseDuration = (d) => Number(String(d || '0').replace('s', ''));

// ---------------------------------------------------------------- Harita çizgisi

// Haritada çizilecek yol: en fazla 150 nokta, [lat, lng], 5 basamak (~1 m)
const MAX_PATH_POINTS = 150;
function thinPath(points) {
  if (!points?.length) return null;
  const step = Math.max(1, Math.ceil(points.length / MAX_PATH_POINTS));
  const out = points.filter((_, i) => i % step === 0);
  if (out[out.length - 1] !== points[points.length - 1]) out.push(points[points.length - 1]);
  return out.map(([lat, lng]) => [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5]);
}

// Google'ın kodlanmış çizgisi (Encoded Polyline Algorithm Format)
function decodePolyline(text) {
  if (typeof text !== 'string') return null;
  const points = [];
  let i = 0, lat = 0, lng = 0;
  while (i < text.length) {
    for (const axis of ['lat', 'lng']) {
      let shift = 0, value = 0, byte;
      do {
        byte = text.charCodeAt(i++) - 63;
        value |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && i < text.length);
      const delta = value & 1 ? ~(value >> 1) : value >> 1;
      if (axis === 'lat') lat += delta;
      else lng += delta;
    }
    points.push([lat / 1e5, lng / 1e5]);
  }
  return thinPath(points);
}

// ---------------------------------------------------------------- Google Routes API

// Google bir kez "kapalı" derse (faturalandırma ya da Routes API etkin değil) aynı hata için
// her istekte tekrar denenmesin; 10 dakika boyunca doğrudan ücretsiz kaynağa geçilir.
let googleDownUntil = 0;

function googleUsable() {
  return Boolean(GOOGLE_KEY) && Date.now() > googleDownUntil;
}

async function googleRoute(from, to, travelMode, departAt, fieldMask) {
  await quota.reserve(['routes']);
  const body = {
    origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
    destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
    travelMode,
    languageCode: 'tr',
    units: 'METRIC',
  };
  if (travelMode === 'DRIVE') {
    body.routingPreference = 'TRAFFIC_AWARE';
    // Trafikli tahmin geçmiş bir saat için yapılamaz; geçmişse şimdiki saat kullanılır.
    if (departAt > new Date(Date.now() + 60 * 1000)) body.departureTime = departAt.toISOString();
  } else {
    body.departureTime = departAt.toISOString();
  }
  try {
    const res = await axios.post('https://routes.googleapis.com/directions/v2:computeRoutes', body, {
      headers: { 'X-Goog-Api-Key': GOOGLE_KEY, 'X-Goog-FieldMask': fieldMask },
      timeout: 15000,
    });
    return res.data?.routes?.[0] || null;
  } catch (err) {
    const status = err.response?.status;
    const message = err.response?.data?.error?.message || err.message;
    console.error(`Google Routes: ${status} ${message}`);
    if (status === 403 || status === 401 || status === 429) {
      googleDownUntil = Date.now() + 10 * 60 * 1000;
    }
    return null;
  }
}

function mapTransitSteps(route) {
  const steps = route.legs?.[0]?.steps || [];
  const out = [];
  for (const s of steps) {
    if (s.travelMode === 'TRANSIT' && s.transitDetails) {
      const t = s.transitDetails;
      const line = t.transitLine || {};
      out.push({
        type: 'transit',
        line: line.nameShort || line.name || '',
        lineName: line.name || '',
        vehicle: line.vehicle?.name?.text || '',
        vehicleType: line.vehicle?.type || '',
        color: line.color || null,
        textColor: line.textColor || null,
        headsign: t.headsign || '',
        from: t.stopDetails?.departureStop?.name || '',
        to: t.stopDetails?.arrivalStop?.name || '',
        departs: t.localizedValues?.departureTime?.time?.text || '',
        stopCount: t.stopCount || 0,
        minutes: minutesFromSeconds(parseDuration(s.staticDuration)),
      });
    } else {
      // Ardışık yürüme adımları tek "yürü" adımında birleşir
      const minutes = parseDuration(s.staticDuration) / 60;
      const last = out[out.length - 1];
      if (last?.type === 'walk') last.minutes += minutes;
      else out.push({ type: 'walk', minutes });
    }
  }
  return out
    .map((st) => (st.type === 'walk' ? { ...st, minutes: Math.max(1, Math.round(st.minutes)) } : st))
    .filter((st) => st.type !== 'walk' || st.minutes >= 1);
}

// ---------------------------------------------------------------- Geoapify (ücretsiz)

async function geoapifyRoute(from, to, mode) {
  const res = await axios.get('https://api.geoapify.com/v1/routing', {
    params: { waypoints: `${from.lat},${from.lng}|${to.lat},${to.lng}`, mode, apiKey: GEOAPIFY_KEY },
    timeout: 15000,
  });
  const feature = res.data?.features?.[0];
  const p = feature?.properties;
  if (!p) throw new ProviderError('Rota bulunamadı.', { status: 404 });
  // GeoJSON: MultiLineString, noktalar [lng, lat]
  const lines = feature.geometry?.type === 'MultiLineString' ? feature.geometry.coordinates : feature.geometry?.type === 'LineString' ? [feature.geometry.coordinates] : [];
  const path = thinPath(lines.flat().map(([lng, lat]) => [lat, lng]));
  return { minutes: minutesFromSeconds(p.time), meters: Math.round(p.distance), ferry: Boolean(p.ferry), path };
}

// Varış noktasının 500 m çevresindeki otoparklar (isimliler önde)
async function nearbyParking(to) {
  if (!GEOAPIFY_KEY) return [];
  try {
    const res = await axios.get('https://api.geoapify.com/v2/places', {
      params: {
        categories: 'parking.cars',
        filter: `circle:${to.lng},${to.lat},500`,
        bias: `proximity:${to.lng},${to.lat}`,
        limit: 15,
        lang: 'tr',
        apiKey: GEOAPIFY_KEY,
      },
      timeout: 15000,
    });
    const items = (res.data?.features || []).map((f) => {
      const p = f.properties || {};
      const raw = p.datasource?.raw || {};
      return {
        name: p.name || null,
        distance_m: Math.round(distanceMeters(to, { lat: p.lat, lng: p.lon })),
        lat: p.lat,
        lng: p.lon,
        fee: raw.fee === 'no' ? false : raw.fee === 'yes' ? true : null,
        underground: raw.parking === 'underground' || raw.parking === 'multi-storey',
      };
    });
    return items
      .sort((a, b) => a.distance_m - b.distance_m)
      .slice(0, 3)
      .map((p) => ({ ...p, name: p.name || 'Otopark' }));
  } catch (err) {
    console.error('Otopark araması:', err.response?.status || err.message);
    return [];
  }
}

// ---------------------------------------------------------------- Kaba tahmin (anahtar yoksa)

function roughEstimate(from, to, mode) {
  const meters = distanceMeters(from, to) * 1.3;
  const perMin = { walk: 80, transit: 250, drive: 330 }[mode];
  const extra = { walk: 0, transit: 10, drive: 5 }[mode];
  return { minutes: Math.max(1, Math.round(meters / perMin) + extra), meters: Math.round(meters) };
}

// ---------------------------------------------------------------- Dışa açık

async function leg({ from, to, mode, departAt }) {
  if (!MODES.includes(mode)) throw new ProviderError('Geçersiz ulaşım türü.', { status: 400 });

  // Aynı iki nokta ve 15 dakikalık zaman dilimi için sonuç önbellekten gelir.
  const bucket = Math.floor(departAt.getTime() / (15 * 60 * 1000));
  const key = [from.lat.toFixed(4), from.lng.toFixed(4), to.lat.toFixed(4), to.lng.toFixed(4), mode, bucket].join(':');

  return cached(key, async () => {
    const result = { mode, minutes: null, meters: null, source: 'estimate', steps: null, parking: null, note: null, path: null };

    // Bu kadar yakında toplu taşıma aramak boşa istek: yürüme süresi verilir.
    if (mode === 'transit' && distanceMeters(from, to) < SHORT_TRANSIT_M) {
      const walk = await leg({ from, to, mode: 'walk', departAt });
      return { ...walk, mode, note: 'Bu kadar yakında yürümek daha hızlı.' };
    }

    if (mode === 'transit' && googleUsable()) {
      const route = await googleRoute(
        from,
        to,
        'TRANSIT',
        departAt,
        'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.steps.travelMode,routes.legs.steps.staticDuration,routes.legs.steps.transitDetails'
      ).catch((err) => {
        result.note = err.message; // günlük sınır doldu
        return null;
      });
      if (route) {
        const steps = mapTransitSteps(route);
        if (steps.some((s) => s.type === 'transit')) {
          return { ...result, minutes: minutesFromSeconds(parseDuration(route.duration)), meters: route.distanceMeters, source: 'google', steps, path: decodePolyline(route.polyline?.encodedPolyline) };
        }
        // Google yürümeyi önerdiyse (toplu taşıma anlamsız kadar yakın)
        return { ...result, minutes: minutesFromSeconds(parseDuration(route.duration)), meters: route.distanceMeters, source: 'google', steps, path: decodePolyline(route.polyline?.encodedPolyline), note: 'Bu iki durak arasında toplu taşımaya gerek yok, yürümek daha hızlı.' };
      }
    }

    if (mode === 'drive') {
      const parkingPromise = nearbyParking(to);
      if (googleUsable()) {
        const route = await googleRoute(from, to, 'DRIVE', departAt, 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline').catch(
          (err) => {
            result.note = err.message;
            return null;
          }
        );
        if (route) {
          return {
            ...result,
            minutes: minutesFromSeconds(parseDuration(route.duration)),
            trafficFreeMinutes: minutesFromSeconds(parseDuration(route.staticDuration)),
            meters: route.distanceMeters,
            source: 'google',
            path: decodePolyline(route.polyline?.encodedPolyline),
            parking: await parkingPromise,
          };
        }
      }
      result.parking = await parkingPromise;
    }

    // Ücretsiz kaynak
    const geoMode = { walk: 'walk', transit: 'approximated_transit', drive: 'drive' }[mode];
    let base;
    if (GEOAPIFY_KEY) {
      try {
        base = await geoapifyRoute(from, to, geoMode);
        result.source = 'geoapify';
      } catch (err) {
        console.error('Geoapify rota:', err.response?.status || err.message);
      }
    }
    if (!base) base = roughEstimate(from, to, mode);

    if (!result.note) {
      if (mode === 'transit') result.note = 'Yaklaşık süre. Hat numaraları Google açıkken görünür.';
      if (mode === 'drive') result.note = 'Trafiksiz süre, akşam trafiğinde uzayabilir.';
    }
    if (mode === 'walk' && base.ferry) result.note = 'Rotada vapur geçişi var.';
    return { ...result, minutes: base.minutes, meters: base.meters, path: base.path || null };
  });
}

module.exports = { leg, MODES, decodePolyline, thinPath };
