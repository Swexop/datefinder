import axios from "axios";

// Sunucu adresi tek yerde. Farklı bir adres için: API_URL=http://... npm start
const api = axios.create({
  baseURL: process.env.API_URL || "http://localhost:4000",
});

// Puan ve yorum filtreleri istemcide uygulanıyor; değiştirince yeniden arama gerekmez.
export async function searchPlaces({ location, category }) {
  const res = await api.post("/api/search", { location, category });
  return res.data.results || [];
}

export async function getSavedRoutes() {
  const res = await api.get("/api/routes");
  return res.data.routes || [];
}

export async function saveRoute({ routeName, stops, notes }) {
  const res = await api.post("/api/save-route", { routeName, stops, notes });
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
