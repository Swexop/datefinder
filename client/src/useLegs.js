import { useEffect, useState } from "react";
import * as api from "./api.js";
import { buildTimeline, defaultLegMode, planDate, pointOf } from "./evening.js";

// Rotadaki her yolun (başlangıç -> 1. durak, 1 -> 2, ...) ulaşım bilgisini sunucudan alır ve
// zaman çizelgesini bu sürelerle hesaplar.
//
// Yol i, i. durağa varan yoldur; seçilen ulaşım türü o durakta "leg_mode" olarak saklanır.
// Kalkış saati önceki yolların süresine bağlı olduğu için istek anahtarında 15 dakikalık dilim var;
// süreler gelince sonraki yolların kalkışı kayabilir ve gerekirse onlar yeniden istenir.
const BUCKET_MIN = 15;

export default function useLegs(route, start, startTime) {
  const [info, setInfo] = useState({}); // id -> { key, status: "loading" | "ok" | "error", data, error }

  const specs = route.map((stop, i) => {
    const fromPlace = i === 0 ? start : route[i - 1];
    const from = pointOf(fromPlace);
    const to = pointOf(stop);
    if (!from || !to) return null;
    const mode = stop.leg_mode || defaultLegMode(from, to);
    const id = `${i === 0 ? "start" : route[i - 1].place_id}>${stop.place_id}:${mode}:${from.lat.toFixed(4)},${from.lng.toFixed(4)}`;
    return { i, from, to, mode, id };
  });

  const legMinutes = (i) => {
    const s = specs[i];
    return s ? info[s.id]?.data?.minutes ?? null : null;
  };
  const timeline = buildTimeline(route, startTime, (i) => legMinutes(i));

  // Başlangıçtan ilk durağa: varıştan geriye doğru kalkış
  const departMinutes = (i) => {
    if (i > 0) return timeline.stops[i].depart;
    const arrive = timeline.stops[0]?.arrive ?? 0;
    return arrive - (legMinutes(0) ?? 30);
  };

  const wanted = specs
    .filter(Boolean)
    .filter((s) => s.i > 0 || start)
    .map((s) => ({ ...s, departAt: departMinutes(s.i), key: `${s.id}@${Math.floor(departMinutes(s.i) / BUCKET_MIN)}` }));
  const wantedKey = wanted.map((w) => w.key).join("|");

  useEffect(() => {
    const missing = wanted.filter((w) => info[w.id]?.key !== w.key);
    if (missing.length === 0) return undefined;
    const timer = setTimeout(() => {
      for (const w of missing) {
        setInfo((prev) => ({ ...prev, [w.id]: { ...prev[w.id], key: w.key, status: "loading" } }));
        api
          .leg({ from: w.from, to: w.to, mode: w.mode, departAt: planDate(w.departAt).toISOString() })
          .then((data) => setInfo((prev) => (prev[w.id]?.key === w.key ? { ...prev, [w.id]: { key: w.key, status: "ok", data } } : prev)))
          .catch((err) => {
            console.warn(err);
            setInfo((prev) =>
              prev[w.id]?.key === w.key
                ? { ...prev, [w.id]: { key: w.key, status: "error", error: api.errorMessage(err, "Ulaşım bilgisi alınamadı.") } }
                : prev
            );
          });
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedKey]);

  const legs = specs.map((s) => (s ? { ...s, ...(info[s.id] || { status: "loading" }) } : null));
  return { timeline, legs, departMinutes };
}
