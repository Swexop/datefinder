// Saatlik hava tahmini: Open-Meteo (anahtarsız, ticari olmayan kullanımda ücretsiz,
// günde 10.000 istekten az). Bir rota tek bir şehir içinde kaldığı için tek nokta yeter.
const axios = require('axios');
const { ProviderError } = require('./geo');

const CACHE_MS = 30 * 60 * 1000;
const CACHE_MAX = 200;
const cache = new Map();

// Hava ızgarası kilometrelerce geniş: koordinatlar ~5 km'ye yuvarlanır, aynı semt tek istekle gelir
const round = (v) => Math.round(v * 20) / 20;

async function hourly({ lat, lng, date }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ProviderError('Geçersiz tarih.', { status: 400 });
  const day = new Date(`${date}T00:00:00Z`);
  const next = new Date(day.getTime() + 864e5).toISOString().slice(0, 10);
  const key = `${round(lat)},${round(lng)},${date}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  let res;
  try {
    res = await axios.get('https://api.open-meteo.com/v1/forecast', {
      params: {
        latitude: round(lat),
        longitude: round(lng),
        hourly: 'temperature_2m,precipitation_probability,weather_code',
        timezone: 'Europe/Istanbul',
        start_date: date,
        end_date: next, // gece yarısından sonraki duraklar için ertesi gün de
      },
      timeout: 10000,
    });
  } catch (err) {
    const reason = err.response?.data?.reason || err.message;
    console.error('Open-Meteo:', err.response?.status || '', reason);
    // Tahmin aralığı dışında (16 günden ileri) ya da servis yanıt vermedi
    throw new ProviderError('Hava tahmini alınamadı.', { status: err.response?.status === 400 ? 400 : 502 });
  }
  const h = res.data?.hourly || {};
  const hours = (h.time || []).map((time, i) => ({
    time, // "2026-12-15T21:00" (İstanbul saati)
    temp: h.temperature_2m?.[i] ?? null,
    rain: h.precipitation_probability?.[i] ?? null,
    code: h.weather_code?.[i] ?? null,
  }));
  const value = { hours };
  cache.delete(key);
  cache.set(key, { at: Date.now(), value });
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return value;
}

module.exports = { hourly };
