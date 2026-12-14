// Akşamın zaman çizelgesi: başlangıç saatinden itibaren her durağa varış/ayrılış saatini
// ve duraklar arasındaki yürüme süresini hesaplar.

// Mekân türüne göre varsayılan kalış süresi (dakika). Kullanıcı her durakta değiştirebilir.
export const STAY_MINUTES = {
  cafe: 60,
  restaurant: 90,
  bar: 90,
  patisserie: 30,
  museum: 75,
  scenic: 30,
  romantic: 75,
};
const DEFAULT_STAY = 60;
export const STAY_STEP = 15;
export const STAY_MIN = 15;
export const STAY_MAX = 240;

// Yürüme: dakikada ~80 m, sokaklar düz çizgiden ~%30 uzun.
const WALK_M_PER_MIN = 80;
const DETOUR = 1.3;
// Bu süreden uzun yürüyüşlerde araç önerilir.
export const LONG_WALK_MIN = 30;

export function stayMinutes(stop) {
  return stop.stay_min || STAY_MINUTES[stop.category] || DEFAULT_STAY;
}

function coords(stop) {
  return stop.geometry?.location || null;
}

function distanceMeters(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// "19:30" -> 1170
export function parseTime(text) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// 1170 -> "19:30" (gece yarısını geçerse 24 saatte sarar)
export function formatTime(minutes) {
  const t = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} dk`;
  return m ? `${h} sa ${m} dk` : `${h} sa`;
}

// Başlangıç noktasından ilk durağa yol. Kısa mesafede yürüyüş, uzunda araç ya da toplu taşıma
// için kaba bir tahmin: şehir içi ~18 km/sa ortalama ve 10 dk bekleme/aktarma payı.
const WALKABLE_M = 2000;
const CITY_M_PER_MIN = 300;
const CITY_BUFFER_MIN = 10;

export function travelFromStart(start, firstStop) {
  const a = start && { lat: start.lat, lng: start.lng };
  const b = firstStop && coords(firstStop);
  if (!a || !b) return null;
  const meters = distanceMeters(a, b) * DETOUR;
  if (meters <= WALKABLE_M) {
    return { meters, minutes: Math.max(1, Math.round(meters / WALK_M_PER_MIN)), mode: "walk" };
  }
  const minutes = Math.round(meters / CITY_M_PER_MIN) + CITY_BUFFER_MIN;
  return { meters, minutes: Math.ceil(minutes / 5) * 5, mode: "city" };
}

// Her durak için { arrive, leave, stay, walk: { minutes, meters } | null } döner.
export function buildTimeline(route, startTime) {
  let clock = parseTime(startTime) ?? 19 * 60;
  let walkedMeters = 0;
  const stops = route.map((stop, i) => {
    let walk = null;
    if (i > 0) {
      const a = coords(route[i - 1]);
      const b = coords(stop);
      if (a && b) {
        const meters = distanceMeters(a, b) * DETOUR;
        walk = { meters, minutes: Math.max(1, Math.round(meters / WALK_M_PER_MIN)) };
        // Plan saatleri 5 dakikaya yuvarlanır: 20:01 yerine 20:05.
        clock = Math.ceil((clock + walk.minutes) / 5) * 5;
        walkedMeters += meters;
      }
    }
    const stay = stayMinutes(stop);
    const arrive = clock;
    clock += stay;
    return { arrive, leave: clock, stay, walk };
  });
  return { stops, end: clock, walkedMeters };
}
