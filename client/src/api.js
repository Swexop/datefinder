import axios from "axios";

// Sunucu adresi tek yerde. Farklı bir adres için: API_URL=http://... npm start
const api = axios.create({
  baseURL: process.env.API_URL || "http://localhost:4000",
});

export async function searchPlaces({ location, category, minRating, minReviews }) {
  const res = await api.post("/api/search", { location, category, minRating, minReviews });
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
