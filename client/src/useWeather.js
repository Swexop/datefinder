import { useEffect, useState } from "react";
import * as api from "./api.js";

// WMO hava kodları (Open-Meteo)
const WEATHER_TEXT = {
  0: "açık", 1: "az bulutlu", 2: "parçalı bulutlu", 3: "kapalı", 45: "sisli", 48: "sisli",
  51: "çisenti", 53: "çisenti", 55: "yoğun çisenti", 56: "dondurucu çisenti", 57: "dondurucu çisenti",
  61: "hafif yağmur", 63: "yağmur", 65: "kuvvetli yağmur", 66: "dondurucu yağmur", 67: "dondurucu yağmur",
  71: "hafif kar", 73: "kar", 75: "yoğun kar", 77: "kar", 80: "sağanak", 81: "sağanak", 82: "kuvvetli sağanak",
  85: "kar sağanağı", 86: "yoğun kar sağanağı", 95: "gök gürültülü fırtına", 96: "dolu ve fırtına", 97: "şiddetli fırtına", 99: "dolu ve fırtına",
};
const WET_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 97, 99]);

// Açık havada geçen duraklar: manzara, romantik, ya da açık oturma alanı olan mekânlar
export function isOutdoor(stop) {
  return stop.category === "scenic" || stop.category === "romantic" || stop.outdoor_seating === true;
}

function localDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// point: rotanın bir noktası, eveningDate: planın günü (gece yarısı).
// Döner: at(dakika) -> { temp, rain, text, wet } ya da null
export default function useWeather(point, eveningDate) {
  const [hours, setHours] = useState(null);
  const date = localDate(eveningDate);
  // Aynı semtte yeni istek atılmasın: ~5 km'lik ızgara
  const key = point ? `${Math.round(point.lat * 20)},${Math.round(point.lng * 20)},${date}` : "";

  useEffect(() => {
    if (!point) {
      setHours(null);
      return undefined;
    }
    let alive = true;
    api
      .weather({ lat: point.lat, lng: point.lng, date })
      .then((data) => alive && setHours(data.hours || []))
      .catch((err) => {
        console.warn(err);
        if (alive) setHours(null); // hava bilgisi yoksa sessizce gösterilmez
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return function at(minutes) {
    if (!hours) return null;
    const h = hours[Math.floor(minutes / 60)]; // dizi planın günü 00:00'dan başlar
    if (!h || h.temp == null) return null;
    return {
      temp: Math.round(h.temp),
      rain: h.rain,
      text: WEATHER_TEXT[h.code] || "",
      // Yağış ihtimali varsa ona bakılır (%50 ve üstü); yoksa hava koduna
      wet: h.rain != null ? h.rain >= 50 : WET_CODES.has(h.code),
    };
  };
}
