// Rotayı sunucuya kaydetmeden paylaşmak için linkin içine yazar: .../#rota=<veri>
// Veri: JSON -> (tarayıcı destekliyorsa) deflate ile sıkıştırma -> base64url.
// O anki konum linke girmez; sadece elle yazılan başlangıç adresi paylaşılır.

const PREFIX = "#rota=";
const MAX_STOPS = 25;

const text = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v, min, max) => (Number.isFinite(v) && v >= min && v <= max ? v : null);
const MODES = ["walk", "transit", "drive"];
const CATEGORIES = ["cafe", "restaurant", "bar", "patisserie", "museum", "cinema", "theater", "scenic", "romantic"];

function packStop(s) {
  const loc = s.geometry?.location || {};
  return {
    i: text(s.place_id, 300),
    n: text(s.name, 120),
    a: text(s.address, 160),
    y: Math.round(loc.lat * 1e5) / 1e5,
    x: Math.round(loc.lng * 1e5) / 1e5,
    c: s.category || undefined,
    s: s.stay_min || undefined,
    m: s.leg_mode || undefined,
    h: s.opening_hours_text || undefined,
    o: s.source === "osm" ? 1 : undefined,
  };
}

// Linkten gelen her alan yeniden doğrulanır: link herkes tarafından değiştirilebilir.
function unpackStop(p) {
  const lat = num(p?.y, -90, 90);
  const lng = num(p?.x, -180, 180);
  const name = text(p?.n, 120);
  if (lat == null || lng == null || !name) return null;
  return {
    place_id: text(p.i, 300) || `paylasim-${lat},${lng}`,
    name,
    address: text(p.a, 160),
    geometry: { location: { lat, lng } },
    category: CATEGORIES.includes(p.c) ? p.c : undefined,
    stay_min: num(p.s, 15, 240) ?? undefined,
    leg_mode: MODES.includes(p.m) ? p.m : undefined,
    opening_hours_text: text(p.h, 300) || null,
    source: p.o === 1 ? "osm" : "google",
  };
}

function toBase64Url(bytes) {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function buildShareUrl({ routeName, startTime, start, route }) {
  const data = {
    v: 1,
    t: text(routeName, 120) || undefined,
    st: startTime,
    // Konum (start.current) paylaşılmaz
    b: start && !start.current ? { q: text(start.query, 120), l: text(start.label, 120), y: start.lat, x: start.lng } : undefined,
    r: route.slice(0, MAX_STOPS).map(packStop),
  };
  const raw = new TextEncoder().encode(JSON.stringify(data));
  let payload;
  if (typeof CompressionStream === "function") payload = "z" + toBase64Url(await pipe(raw, new CompressionStream("deflate-raw")));
  else payload = "j" + toBase64Url(raw);
  const base = window.location.origin + window.location.pathname;
  return base + PREFIX + payload;
}

// Linkteki rotayı okur; yoksa ya da bozuksa null
export async function readShareHash(hash) {
  if (!hash || !hash.startsWith(PREFIX)) return null;
  const payload = hash.slice(PREFIX.length);
  if (payload.length > 20000) return null;
  try {
    let bytes = fromBase64Url(payload.slice(1));
    if (payload[0] === "z") {
      if (typeof DecompressionStream !== "function") return null;
      bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
    } else if (payload[0] !== "j") return null;
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (data?.v !== 1 || !Array.isArray(data.r)) return null;
    const route = data.r.slice(0, MAX_STOPS).map(unpackStop).filter(Boolean);
    if (route.length === 0) return null;
    const b = data.b;
    const lat = num(b?.y, -90, 90);
    const lng = num(b?.x, -180, 180);
    return {
      routeName: text(data.t, 120),
      startTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(data.st) ? data.st : null,
      start: b && lat != null && lng != null ? { query: text(b.q, 120), label: text(b.l, 120), lat, lng } : null,
      route,
    };
  } catch {
    return null;
  }
}

// WhatsApp ve paylaşım menüsü için kısa özet
export function shareSummary({ routeName, route, timeline, formatTime }) {
  const lines = [routeName ? `Akşamın rotası: ${routeName}` : "Akşamın rotası"];
  route.forEach((stop, i) => {
    const t = timeline.stops[i];
    lines.push(`${t ? formatTime(t.arrive) : ""} ${stop.name}`.trim());
  });
  lines.push(`Akşam ${formatTime(timeline.end)} civarı biter.`);
  return lines.join("\n");
}
