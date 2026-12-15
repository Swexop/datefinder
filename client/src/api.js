import axios from "axios";

// Sunucu adresi tek yerde. Geliştirirken ayrı port; derlenmiş sürümde arayüzü sunan sunucunun kendisi.
// Farklı bir adres için: API_URL=http://... npm start (ya da derlerken)
const api = axios.create({
  baseURL: process.env.API_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:4000"),
});

// Hangi veri kaynaklarının sunucuda ayarlı olduğu.
export async function getProviders() {
  const res = await api.get("/api/providers");
  return res.data;
}

// source: "google" | "osm". Puan ve yorum filtreleri istemcide uygulanıyor.
// Dönüş: { source, origin: { lat, lng, label }, results }
export async function searchPlaces({ location, category, source }) {
  const res = await api.post("/api/search", { location, category, source });
  return res.data;
}

export async function getSavedRoutes() {
  const res = await api.get("/api/routes");
  return res.data.routes || [];
}

// Saatlik hava tahmini: { hours: [{ time: "2026-12-15T21:00", temp, rain, code }] }
export async function weather({ lat, lng, date }) {
  const res = await api.get("/api/weather", { params: { lat, lng, date } });
  return res.data;
}

// İki nokta arası yol: { mode, minutes, meters, source, steps, parking, note }
export async function leg({ from, to, mode, departAt }) {
  const res = await api.post("/api/leg", { from, to, mode, departAt });
  return res.data;
}

export async function geocode(q) {
  const res = await api.get("/api/geocode", { params: { q } });
  return res.data; // { lat, lng, label }
}

export async function saveRoute({ routeName, stops, notes, startTime, start }) {
  const res = await api.post("/api/save-route", { routeName, stops, notes, startTime, start });
  return res.data;
}

export async function deleteRoute(id) {
  await api.delete(`/api/routes/${encodeURIComponent(id)}`);
}

export async function analyzePlace(placeId) {
  const res = await api.get(`/api/analyze-place/${encodeURIComponent(placeId)}`);
  return res.data;
}

// Sunucunun gönderdiği hata metnini, yoksa verilen yedek metni döndürür.
export function errorMessage(err, fallback) {
  if (!err.response) return "Sunucuya ulaşılamıyor. Sunucunun çalıştığından emin ol.";
  return err.response.data?.error || fallback;
}

// Sunucunun hata kodu (ör. GOOGLE_UNAVAILABLE), yoksa null.
export function errorCode(err) {
  return err.response?.data?.code || null;
}
