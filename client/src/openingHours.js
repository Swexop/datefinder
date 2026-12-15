// OpenStreetMap opening_hours metninin sık kullanılan kısmını okur:
//   "Mo-Fr 09:00-18:00; Sa 10:00-14:00", "Tu-Su 12:00-16:00, 17:00-00:30", "24/7", "Mo off",
//   "Mo-Th 08:00-02:00" (gece yarısını aşan), "Tu-Su 10:00-19:00, Su 12:00-18:00" (ek kural).
// Anlaşılmayan bir parça varsa tahmin yürütmek yerine null döner ("bilinmiyor").
// Resmî tatil (PH) ve okul tatili (SH) kuralları atlanır.

const DAY_CODES = ["mo", "tu", "we", "th", "fr", "sa", "su"];
// Türkçe yazılmış saatler de oluyor: "Salı-Pazar 14:30-01:30"
const TR_DAYS = {
  pzt: 0, pazartesi: 0, sal: 1, salı: 1, çar: 2, çarşamba: 2, per: 3, perşembe: 3,
  cum: 4, cuma: 4, cmt: 5, cumartesi: 5, paz: 6, pazar: 6,
};

function dayIndex(token) {
  const t = token.toLocaleLowerCase("tr");
  if (DAY_CODES.includes(t)) return DAY_CODES.indexOf(t);
  return t in TR_DAYS ? TR_DAYS[t] : -1;
}

const DAY_WORD = "[A-Za-zÇĞİÖŞÜçğıöşü]{2,}";
const DAYS_RE = new RegExp(`^(${DAY_WORD}(?:\\s*-\\s*${DAY_WORD})?(?:\\s*,\\s*${DAY_WORD}(?:\\s*-\\s*${DAY_WORD})?)*)\\s*(.*)$`);
const TIME_RE = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/;

// "Mo-We, Fr" -> [0,1,2,4]; PH/SH gibi gün olmayan kodlar null (kural atlanır)
function parseDays(text) {
  const days = new Set();
  for (const part of text.split(",")) {
    const [a, b] = part.split("-").map((s) => s.trim());
    if (/^(ph|sh)$/i.test(a)) continue;
    const from = dayIndex(a);
    const to = b === undefined ? from : dayIndex(b);
    if (from < 0 || to < 0) return undefined; // tanınmayan kelime: bütün metin bilinmiyor
    for (let d = from; ; d = (d + 1) % 7) {
      days.add(d);
      if (d === to) break;
    }
  }
  return days.size ? [...days] : null;
}

// "12:00-16:00, 17:00-00:30" -> [[720, 960], [1020, 1470]]  (bitiş ertesi güne taşabilir)
function parseTimes(text) {
  const out = [];
  for (const part of text.split(",")) {
    const m = part.trim().match(TIME_RE);
    if (!m) return undefined;
    const start = +m[1] * 60 + +m[2];
    let end = +m[3] * 60 + +m[4];
    if (start > 1440 || end > 48 * 60) return undefined;
    if (end <= start) end += 1440;
    out.push([start, end]);
  }
  return out;
}

// Metni haftalık çizelgeye çevirir: week[gün] = [[başla, bitir], ...], Pazartesi = 0
export function parseOpeningHours(text) {
  try {
    return parseWeek(text);
  } catch {
    return null; // tanınmayan gün ya da saat biçimi
  }
}

function parseWeek(text) {
  if (!text || typeof text !== "string") return null;
  const src = text.trim();
  if (/^24\/7$/.test(src)) return Array.from({ length: 7 }, () => [[0, 1440]]);

  const week = Array.from({ length: 7 }, () => null); // null = bu gün için kural yok
  for (const rule of src.split(/\s*(?:;|\|\|)\s*/).filter(Boolean)) {
    // Gün listesinden sonra gelen virgül yeni bir ek kural başlatır: "..., Su 12:00-18:00"
    // (sadece bir saatten sonra gelen virgül; "Mo, We-Su 09:00-18:00"daki virgül gün listesinin parçası)
    const pieces = rule.split(/(?<=\d)\s*,\s*(?=[A-Za-zÇĞİÖŞÜçğıöşü]{2,})/);
    pieces.forEach((piece, i) => {
      let days = [0, 1, 2, 3, 4, 5, 6];
      let rest = piece.trim();
      const dm = rest.match(DAYS_RE);
      if (dm && !/^\d/.test(rest) && !/^(off|closed)$/i.test(rest)) {
        const parsed = parseDays(dm[1]);
        if (parsed === undefined) throw new Error("gün");
        if (parsed === null) return; // sadece PH/SH kuralı
        days = parsed;
        rest = dm[2].trim();
      }
      let intervals;
      if (/^(off|closed)$/i.test(rest)) intervals = [];
      else if (rest === "") intervals = [[0, 1440]];
      else {
        intervals = parseTimes(rest);
        if (intervals === undefined) throw new Error("saat");
      }
      for (const d of days) {
        // ";" ile gelen kural o günleri baştan yazar, "," ile gelen ek kural üstüne ekler
        week[d] = i === 0 ? [...intervals] : [...(week[d] || []), ...intervals];
      }
    });
  }
  return week.some((d) => d !== null) ? week.map((d) => d || []) : null;
}

// Günün açık aralıkları, önceki günden taşanlar dahil; dakikalar o günün gece yarısından
function intervalsOn(week, day) {
  const prev = week[(day + 6) % 7]
    .filter(([, e]) => e > 1440)
    .map(([, e]) => [0, e - 1440]);
  return [...prev, ...week[day]].sort((a, b) => a[0] - b[0]);
}

// Kalış sırasında mekân açık mı?
// date: varış günü (gece yarısı yerel saat), arrive/leave: o günün gece yarısından dakika.
// Döner: { status: "open" | "closes" | "closed", until, opensAt, closedAt } ya da bilinmiyorsa null.
// closedAt: o gün varıştan önce kapandığı saat; opensAt ve closedAt ikisi de yoksa o gün hiç açılmıyor.
export function checkStay(text, date, arrive, leave) {
  const week = parseOpeningHours(text);
  if (!week) return null;
  const jsDay = new Date(date.getTime() + Math.floor(arrive / 1440) * 864e5).getDay();
  const day = (jsDay + 6) % 7; // Pazartesi = 0
  const at = ((arrive % 1440) + 1440) % 1440;
  const stayEnd = at + (leave - arrive);

  const today = intervalsOn(week, day);
  const current = today.find(([s, e]) => s <= at && at < e);
  if (!current) {
    const next = today.find(([s]) => s > at);
    const earlier = today.filter(([, e]) => e <= at).pop();
    return { status: "closed", opensAt: next ? next[0] : null, closedAt: earlier ? earlier[1] % 1440 : null };
  }
  // Aralık gece yarısında bitip ertesi gün 00:00'da devam ediyorsa birleştir (ör. 24/7)
  let end = current[1];
  if (end >= 1440) {
    const tomorrow = week[(day + 1) % 7].find(([s]) => s === 0);
    if (tomorrow) end = Math.max(end, 1440 + tomorrow[1]);
  }
  if (end < stayEnd) return { status: "closes", until: end % 1440 };
  return { status: "open", until: end >= 1440 * 2 ? null : end % 1440 };
}
