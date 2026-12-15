// Akşamın zaman çizelgesi: başlangıç saatinden itibaren her durağa varış/ayrılış saatini
// ve duraklar arasındaki yürüme süresini hesaplar.

// Mekân türüne göre varsayılan kalış süresi (dakika). Kullanıcı her durakta değiştirebilir.
export const STAY_MINUTES = {
  cafe: 60,
  restaurant: 90,
  bar: 90,
  patisserie: 30,
  museum: 75,
  cinema: 150, // film ve reklamlar
  theater: 150, // oyun ve ara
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

// Her durak için { arrive, leave, stay, walk: { minutes, meters } | null, depart } döner.
// legMinutes(i): i. durağa gelen yolun sunucudan hesaplanmış süresi (dk) ya da null.
// Yoksa kuş uçuşu yürüme tahmini kullanılır.
export function buildTimeline(route, startTime, legMinutes = () => null) {
  let clock = parseTime(startTime) ?? 19 * 60;
  let walkedMeters = 0;
  const stops = route.map((stop, i) => {
    let walk = null;
    let depart = null;
    if (i > 0) {
      depart = clock; // önceki duraktan çıkış
      const a = coords(route[i - 1]);
      const b = coords(stop);
      if (a && b) {
        const meters = distanceMeters(a, b) * DETOUR;
        walk = { meters, minutes: Math.max(1, Math.round(meters / WALK_M_PER_MIN)) };
        const minutes = legMinutes(i) ?? walk.minutes;
        // Plan saatleri 5 dakikaya yuvarlanır: 20:01 yerine 20:05.
        clock = Math.ceil((clock + minutes) / 5) * 5;
        walkedMeters += meters;
      }
    }
    const stay = stayMinutes(stop);
    const arrive = clock;
    clock += stay;
    return { arrive, leave: clock, stay, walk, depart };
  });
  return { stops, end: clock, walkedMeters };
}

// Varsayılan ulaşım: 1,5 km'ye kadar yürüyüş, ötesi toplu taşıma
export const WALK_DEFAULT_LIMIT_M = 1500;
export function defaultLegMode(a, b) {
  if (!a || !b) return "walk";
  return distanceMeters(a, b) * DETOUR <= WALK_DEFAULT_LIMIT_M ? "walk" : "transit";
}

// "19:40" planı için gerçek bir tarih: bugün, saat çoktan geçtiyse yarın
export function planDate(minutes) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setMinutes(((minutes % 1440) + 1440) % 1440);
  if (d.getTime() < Date.now() - 30 * 60 * 1000) d.setDate(d.getDate() + 1);
  return d;
}

export function pointOf(placeOrStart) {
  if (!placeOrStart) return null;
  if (Number.isFinite(placeOrStart.lat)) return { lat: placeOrStart.lat, lng: placeOrStart.lng };
  return coords(placeOrStart);
}

// Saatten sonra gelen eki okunuşa göre seçer: "19:00'a kadar", "20:00'ye kadar", "13:00'te", "12:00'de".
// Okunuşta son kelime: dakika sıfır değilse dakika ("19:30" -> otuz), sıfırsa saat ("20:00" -> yirmi).
const LAST_WORD_ONES = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const LAST_WORD_TENS = ["", "on", "yirmi", "otuz", "kırk", "elli"];
const SUFFIX = {
  sıfır: ["a", "da"], bir: ["e", "de"], iki: ["ye", "de"], üç: ["e", "te"], dört: ["e", "te"], beş: ["e", "te"],
  altı: ["ya", "da"], yedi: ["ye", "de"], sekiz: ["e", "de"], dokuz: ["a", "da"], on: ["a", "da"],
  yirmi: ["ye", "de"], otuz: ["a", "da"], kırk: ["a", "ta"], elli: ["ye", "de"],
};
function lastWord(n) {
  return n % 10 ? LAST_WORD_ONES[n % 10] : n === 0 ? "sıfır" : LAST_WORD_TENS[n / 10];
}
// kind: "dative" (-e/-a: "'e kadar") ya da "locative" (-de/-da: "'de kapanıyor")
export function timeWithSuffix(minutes, kind) {
  const text = formatTime(minutes);
  const [h, m] = text.split(":").map(Number);
  const word = m ? lastWord(m) : lastWord(h);
  return `${text}'${SUFFIX[word][kind === "dative" ? 0 : 1]}`;
}
