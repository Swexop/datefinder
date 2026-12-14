//import React, { useState, useEffect } from "react";
//import axios from "axios";
//import { Reorder } from "framer-motion";
//
//function Badge({ children, className = "" }) {
//  return (
//    <span className={`px-2 py-1 text-sm rounded bg-gray-200 text-gray-800 ${className}`}>
//      {children}
//    </span>
//  );
//}
//
//export default function App() {
//  const [location, setLocation] = useState("");
//  const [category, setCategory] = useState("cafe");
//  const [minRating, setMinRating] = useState(0);
//  const [minReviews, setMinReviews] = useState(0);
//  const [results, setResults] = useState([]);
//  const [route, setRoute] = useState([]);
//  const [sortOption, setSortOption] = useState("rating");
//  const [notes, setNotes] = useState("");
//  const [favorites, setFavorites] = useState([]);
//  const [savedRoutes, setSavedRoutes] = useState([]);
//  const [routeName, setRouteName] = useState("");
//  const [loading, setLoading] = useState(false);
//
//  // --- LocalStorage: Favorites ---
//  useEffect(() => {
//    const savedFavs = localStorage.getItem("favorites");
//    if (savedFavs) setFavorites(JSON.parse(savedFavs));
//  }, []);
//
//  useEffect(() => {
//    localStorage.setItem("favorites", JSON.stringify(favorites));
//  }, [favorites]);
//
//  // --- Fetch saved routes ---
//  async function fetchSavedRoutes() {
//    try {
//      const resp = await axios.get("http://localhost:4000/api/routes");
//      setSavedRoutes(resp.data.routes || []);
//    } catch (err) {
//      console.error(err);
//    }
//  }
//
//  useEffect(() => {
//    fetchSavedRoutes();
//  }, []);
//
//  // --- Search ---
//  async function searchLocation() {
//    if (!location) return;
//    setLoading(true);
//    try {
//      const res = await axios.post("http://localhost:4000/api/search", {
//        location,
//        category,
//        minRating,
//        minReviews,
//      });
//      let data = res.data.results || [];
//
//      if (sortOption === "rating")
//        data = data.sort((a, b) => (b.rating || 0) - (a.rating || 0));
//      else if (sortOption === "reviews")
//        data = data.sort((a, b) => (b.user_ratings_total || 0) - (a.user_ratings_total || 0));
//
//      setResults(data);
//    } catch (err) {
//      console.error(err);
//      alert("Arama çalışırken hata oluştu");
//    } finally {
//      setLoading(false);
//    }
//  }
//
//  function addToRoute(place) {
//    if (route.some((x) => x.place_id === place.place_id)) return;
//    setRoute([...route, place]);
//  }
//
//  function toggleFavorite(place) {
//    if (favorites.some((f) => f.place_id === place.place_id)) {
//      setFavorites(favorites.filter((f) => f.place_id !== place.place_id));
//    } else {
//      setFavorites([...favorites, place]);
//    }
//  }
//
//  async function saveRoute() {
//    if (route.length === 0) return alert("Rota boş");
//    if (!routeName) return alert("Rota ismi girin");
//
//    try {
//      const resp = await axios.post("http://localhost:4000/api/save-route", {
//        routeName,
//        stops: route,
//        notes,
//      });
//
//      if (resp.data.success) {
//        alert("Rota başarıyla kaydedildi!");
//        setRoute([]);
//        setRouteName("");
//        fetchSavedRoutes();
//      }
//    } catch (err) {
//      console.log(err);
//      alert("Rota kaydedilemedi");
//    }
//  }
//
//  function openRouteInGoogle() {
//    if (route.length === 0) return alert("Rota boş");
//    const baseUrl = "https://www.google.com/maps/dir/";
//    const query = route.map((r) => encodeURIComponent(r.name + " " + (r.address || ""))).join("/");
//    window.open(baseUrl + query, "_blank");
//  }
//
//  async function deleteSavedRoute(id) {
//    try {
//      await axios.delete(`http://localhost:4000/api/routes/${id}`);
//      fetchSavedRoutes();
//    } catch (err) {
//      console.error(err);
//    }
//  }
//
//  return (
//    <div className="p-6 h-screen flex gap-4">
//      {/* --- Left Column: Search + Results --- */}
//      <div className="flex-1 overflow-y-auto">
//        <h1 className="text-3xl font-bold mb-4">DateFinder</h1>
//
//        {/* Search */}
//        <div className="mb-4 flex flex-col gap-2">
//          <input
//            className="p-2 border rounded w-full"
//            placeholder="Konum gir (örn: Karaköy)"
//            value={location}
//            onChange={(e) => setLocation(e.target.value)}
//          />
//          <button className="px-4 py-2 bg-blue-600 text-white rounded" onClick={searchLocation}>
//            Ara
//          </button>
//        </div>
//
//        {/* Filters */}
//        <div className="mb-4 flex flex-wrap gap-2 items-center">
//          <select value={category} onChange={(e) => setCategory(e.target.value)} className="p-2 border rounded">
//            <option value="cafe">Cafe</option>
//            <option value="restaurant">Restaurant</option>
//            <option value="bar">Bar</option>
//            <option value="museum">Müze</option>
//            <option value="patisserie">Pastane</option>
//            <option value="scenic">Manzara / Deniz</option>
//            <option value="romantic">Romantik</option>
//          </select>
//
//          <input
//            type="number"
//            min={0}
//            max={5}
//            step={0.1}
//            placeholder="Min. Puan"
//            value={minRating}
//            onChange={(e) => setMinRating(Number(e.target.value))}
//            className="p-2 border rounded w-24"
//          />
//          <input
//            type="number"
//            min={0}
//            placeholder="Min. Yorum"
//            value={minReviews}
//            onChange={(e) => setMinReviews(Number(e.target.value))}
//            className="p-2 border rounded w-24"
//          />
//
//          <select
//            value={sortOption}
//            onChange={(e) => setSortOption(e.target.value)}
//            className="p-2 border rounded"
//          >
//            <option value="rating">Puana Göre</option>
//            <option value="reviews">Yorum Sayısına Göre</option>
//          </select>
//        </div>
//
//        {/* Results */}
//        {loading ? (
//          <div>Yükleniyor...</div>
//        ) : (
//          <div className="grid gap-3">
//            {results.map((r) => (
//              <div key={r.place_id} className="p-3 border rounded flex flex-col gap-1">
//                <div className="flex justify-between">
//                  <h2 className="font-semibold">{r.name}</h2>
//                  <button
//                    onClick={() => toggleFavorite(r)}
//                    className="px-2 py-1 bg-yellow-400 rounded text-xs"
//                  >
//                    {favorites.some((f) => f.place_id === r.place_id) ? "Favorilerden Çıkar" : "Favorilere Ekle"}
//                  </button>
//                </div>
//                <div className="text-sm text-gray-700">{r.address}</div>
//                <div className="flex gap-2 mt-1">
//                  <Badge>⭐ {r.rating || "N/A"}</Badge>
//                  <Badge>💬 {r.user_ratings_total || 0}</Badge>
//                </div>
//                <button
//                  onClick={() => addToRoute(r)}
//                  className="mt-2 px-3 py-1 bg-green-600 text-white rounded"
//                >
//                  Rota +
//                </button>
//              </div>
//            ))}
//          </div>
//        )}
//      </div>
//
//      {/* --- Sağ Sütun: Rota, Kaydedilenler, Favoriler --- */}
//      <div className="w-96 flex flex-col gap-4 overflow-y-auto">
//        <h2 className="text-xl font-semibold">Rota Oluştur</h2>
//        <input
//          type="text"
//          placeholder="Rota ismi girin"
//          value={routeName}
//          onChange={(e) => setRouteName(e.target.value)}
//          className="w-full mb-2 p-2 border rounded"
//        />
//
//        <Reorder.Group axis="y" values={route} onReorder={setRoute} className="mb-2">
//          {route.map((item) => (
//            <Reorder.Item
//              key={item.place_id}
//              value={item}
//              className="p-2 border rounded mb-1 flex justify-between items-center"
//            >
//              <span>{item.name}</span>
//              <a
//                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.name + " " + (item.address || ""))}`}
//                target="_blank"
//                rel="noopener noreferrer"
//                className="px-2 py-1 bg-blue-600 text-white rounded text-xs"
//              >
//                Aç
//              </a>
//            </Reorder.Item>
//          ))}
//        </Reorder.Group>
//
//        <textarea
//          className="w-full mb-2 p-2 border rounded"
//          rows={3}
//          placeholder="Not ekleyin..."
//          value={notes}
//          onChange={(e) => setNotes(e.target.value)}
//        />
//
//        <div className="flex gap-2 mb-4">
//          <button onClick={saveRoute} className="px-4 py-2 bg-green-600 text-white rounded">
//            Kaydet
//          </button>
//          <button
//            onClick={() => {
//              if (route.length === 0) return alert("Rota boş");
//              const baseUrl = "https://www.google.com/maps/dir/";
//              const query = route
//                .map((r) => encodeURIComponent(r.name + " " + (r.address || "")))
//                .join("/");
//              window.open(baseUrl + query, "_blank");
//            }}
//            className="px-4 py-2 bg-purple-600 text-white rounded"
//          >
//            Rota Google Maps’te Aç
//          </button>
//          <button
//            onClick={() => {
//              setRoute([]);
//              setNotes("");
//              setRouteName("");
//            }}
//            className="px-4 py-2 bg-gray-500 text-white rounded"
//          >
//            Rota Sıfırla
//          </button>
//        </div>
//
//        {/* Saved Routes */}
//        <h2 className="text-xl font-semibold">Kaydedilen Rotalar</h2>
//        <div className="grid gap-2 mb-4">
//          {savedRoutes.map((r) => (
//            <div key={r.id} className="p-2 border rounded flex justify-between items-center gap-2">
//              <span>{r.title}</span>
//              <div className="flex gap-1">
//                <button
//                  onClick={() => {
//                    setRoute(r.stops || []);
//                    setNotes(r.notes || "");
//                    setRouteName(r.title || "");
//                  }}
//                  className="px-2 py-1 bg-blue-500 text-white rounded text-xs"
//                >
//                  Rota Getir
//                </button>
//                <button
//                  onClick={() => deleteSavedRoute(r.id)}
//                  className="px-2 py-1 bg-red-500 text-white rounded text-xs"
//                >
//                  Sil
//                </button>
//              </div>
//            </div>
//          ))}
//        </div>
//
//        {/* Favorites */}
//        <h2 className="text-xl font-semibold">Favoriler</h2>
//        <div className="grid gap-2">
//          {favorites.map((f) => (
//            <div key={f.place_id} className="p-2 border rounded flex justify-between items-center">
//              <span>{f.name}</span>
//              <button
//                onClick={() => toggleFavorite(f)}
//                className="px-2 py-1 bg-red-400 text-white rounded text-xs"
//              >
//                Çıkar
//              </button>
//            </div>
//          ))}
//        </div>
//      </div>
//    </div>
//  );
//}



//// client/src/App.jsx
//import React, { useState, useEffect } from "react";
//import axios from "axios";
//import { Reorder } from "framer-motion";
//
//function Badge({ children, className = "" }) {
//  return (
//    <span className={`px-2 py-1 text-sm rounded bg-gray-200 text-gray-800 ${className}`}>
//      {children}
//    </span>
//  );
//}
//
//export default function App() {
//  const [location, setLocation] = useState("");
//  const [category, setCategory] = useState("cafe");
//  const [minRating, setMinRating] = useState(0);
//  const [minReviews, setMinReviews] = useState(0);
//  const [results, setResults] = useState([]);
//  const [route, setRoute] = useState([]);
//  const [sortOption, setSortOption] = useState("rating");
//  const [notes, setNotes] = useState("");
//  const [favorites, setFavorites] = useState([]);
//  const [savedRoutes, setSavedRoutes] = useState([]);
//  const [routeName, setRouteName] = useState("");
//  const [loading, setLoading] = useState(false);
//
//  // Analysis state: per placeId
//  const [expandedPlace, setExpandedPlace] = useState(null);
//  const [placeAnalysis, setPlaceAnalysis] = useState({}); // { [placeId]: analysis }
//  const [placeReviews, setPlaceReviews] = useState({});   // { [placeId]: [reviews] }
//  const [loadingAnalysis, setLoadingAnalysis] = useState({}); // { [placeId]: true/false }
//
//  useEffect(() => {
//    // load saved routes
//    async function fetchSaved() {
//      try {
//        const r = await axios.get("http://localhost:4000/api/routes");
//        setSavedRoutes(r.data.routes || []);
//      } catch (e) {
//        console.warn('saved routes fetch failed', e);
//      }
//    }
//    fetchSaved();
//
//    // load favorites from localStorage
//    const f = localStorage.getItem('favorites');
//    if (f) setFavorites(JSON.parse(f));
//  }, []);
//
//  useEffect(() => {
//    localStorage.setItem('favorites', JSON.stringify(favorites));
//  }, [favorites]);
//
//  async function searchLocation() {
//    if (!location) return;
//    setLoading(true);
//    try {
//      const res = await axios.post("http://localhost:4000/api/search", {
//        location,
//        category,
//        minRating,
//        minReviews,
//      });
//      let data = res.data.results || [];
//      if (sortOption === "rating") data = data.sort((a,b)=> (b.rating||0)-(a.rating||0));
//      if (sortOption === "reviews") data = data.sort((a,b)=> (b.user_ratings_total||0)-(a.user_ratings_total||0));
//      setResults(data);
//    } catch (err) {
//      console.error(err);
//      alert("Arama çalışırken hata oluştu");
//    } finally {
//      setLoading(false);
//    }
//  }
//
//  function addToRoute(place) {
//    if (route.some(x=> x.place_id === place.place_id)) return;
//    setRoute([...route, place]);
//  }
//
//  function toggleFavorite(place) {
//    if (favorites.some(f => f.place_id === place.place_id)) {
//      setFavorites(favorites.filter(f => f.place_id !== place.place_id));
//    } else {
//      setFavorites([...favorites, place]);
//    }
//  }
//
//  async function saveRoute() {
//    if (route.length === 0) return alert("Rota boş");
//    if (!routeName) return alert("Rota ismi girin");
//    try {
//      const resp = await axios.post("http://localhost:4000/api/save-route", {
//        routeName,
//        stops: route,
//        notes
//      });
//      if (resp.data.success) {
//        alert('Rota kaydedildi');
//        setRoute([]); setRouteName(''); fetchSavedRoutesLocal();
//      }
//    } catch (e) {
//      console.error(e); alert('Kaydetme hatası');
//    }
//  }
//
//  async function fetchSavedRoutesLocal() {
//    try {
//      const r = await axios.get("http://localhost:4000/api/routes");
//      setSavedRoutes(r.data.routes || []);
//    } catch (e) { console.warn(e); }
//  }
//
//  function openRouteInGoogle() {
//    if (route.length === 0) return alert('Rota boş');
//    const base = 'https://www.google.com/maps/dir/';
//    const q = route.map(r => encodeURIComponent(`${r.name} ${r.address || ''}`)).join('/');
//    window.open(base + q, '_blank');
//  }
//
//  async function deleteSavedRoute(id) {
//    try {
//      await axios.delete(`http://localhost:4000/api/routes/${id}`);
//      fetchSavedRoutesLocal();
//    } catch (e) { console.error(e); }
//  }
//
//  // === NEW: fetch analysis for a place
//  async function fetchAnalysis(placeId) {
//    if (!placeId) return;
//    // if already loaded, just toggle expand
//    if (placeAnalysis[placeId]) {
//      setExpandedPlace(expandedPlace === placeId ? null : placeId);
//      return;
//    }
//
//    setLoadingAnalysis(prev => ({ ...prev, [placeId]: true }));
//    setExpandedPlace(placeId);
//    try {
//      const res = await axios.get(`http://localhost:4000/api/analyze-place/${placeId}`);
//      if (res.data.success) {
//        setPlaceAnalysis(prev => ({ ...prev, [placeId]: res.data.analysis }));
//        setPlaceReviews(prev => ({ ...prev, [placeId]: res.data.reviews || [] }));
//      } else {
//        setPlaceAnalysis(prev => ({ ...prev, [placeId]: { summary: 'Analiz alınamadı.' } }));
//        setPlaceReviews(prev => ({ ...prev, [placeId]: [] }));
//      }
//    } catch (e) {
//      console.error(e);
//      setPlaceAnalysis(prev => ({ ...prev, [placeId]: { summary: 'Analiz çağrısı sırasında hata.' } }));
//      setPlaceReviews(prev => ({ ...prev, [placeId]: [] }));
//    } finally {
//      setLoadingAnalysis(prev => ({ ...prev, [placeId]: false }));
//    }
//  }
//
//  // helper to convert price_level to human text
//  function priceLevelText(level) {
//    if (level === null || level === undefined) return 'Bilinmiyor';
//    switch (Number(level)) {
//      case 0: return 'Ücretsiz / Çok ucuz';
//      case 1: return 'Ucuz';
//      case 2: return 'Orta';
//      case 3: return 'Pahalı';
//      case 4: return 'Çok pahalı';
//      default: return 'Bilinmiyor';
//    }
//  }
//
//  return (
//    <div className="p-6 h-screen flex gap-4">
//      <div className="flex-1 overflow-y-auto">
//        <h1 className="text-3xl font-bold mb-4">DateFinder</h1>
//
//        <div className="mb-4">
//          <input className="p-2 border rounded w-full" placeholder="Konum (örn: Karaköy)" value={location} onChange={e=>setLocation(e.target.value)} />
//          <div className="flex gap-2 mt-2">
//            <select value={category} onChange={e=>setCategory(e.target.value)} className="p-2 border rounded">
//              <option value="cafe">Cafe</option>
//              <option value="restaurant">Restaurant</option>
//              <option value="bar">Bar</option>
//              <option value="museum">Müze</option>
//              <option value="patisserie">Pastane</option>
//              <option value="scenic">Manzara</option>
//              <option value="romantic">Romantik</option>
//            </select>
//
//            <input type="number" step="0.1" className="p-2 border rounded w-24" placeholder="Min puan" value={minRating} onChange={e=>setMinRating(Number(e.target.value))} />
//            <input type="number" className="p-2 border rounded w-24" placeholder="Min yorum" value={minReviews} onChange={e=>setMinReviews(Number(e.target.value))} />
//
//            <select value={sortOption} onChange={e=>setSortOption(e.target.value)} className="p-2 border rounded">
//              <option value="rating">Puana Göre</option>
//              <option value="reviews">Yorum Sayısına Göre</option>
//            </select>
//
//            <button className="px-4 py-2 bg-blue-600 text-white rounded" onClick={searchLocation}>
//              {loading ? 'Aranıyor...' : 'Ara'}
//            </button>
//          </div>
//        </div>
//
//        <div className="grid gap-3">
//          {results.map(r => (
//            <div key={r.place_id} className="p-3 border rounded flex flex-col gap-2">
//              <div className="flex justify-between items-start">
//                <div>
//                  <h3 className="font-semibold">{r.name}</h3>
//                  <div className="text-sm text-gray-600">{r.address}</div>
//                </div>
//                <div className="flex flex-col items-end gap-2">
//                  <Badge>⭐ {r.rating || 'N/A'}</Badge>
//                  <Badge>💬 {r.user_ratings_total || 0}</Badge>
//                </div>
//              </div>
//
//              <div className="flex gap-2">
//                <a className="text-blue-600 underline text-sm" target="_blank" rel="noreferrer"
//                   href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.name)}`}>
//                  Maps
//                </a>
//                <a className="text-blue-600 underline text-sm" target="_blank" rel="noreferrer"
//                   href={`https://www.google.com/search?q=${encodeURIComponent(r.name)}`}>
//                  Google
//                </a>
//                {r.website && <a className="text-blue-600 underline text-sm" target="_blank" rel="noreferrer" href={r.website}>Website</a>}
//
//                <button className="px-2 py-1 bg-green-600 text-white rounded text-sm" onClick={()=>addToRoute(r)}>Rota +</button>
//
//                {/* ANALYSIS BUTTON */}
//                <button
//                  className="px-2 py-1 bg-gray-800 text-white rounded text-sm"
//                  onClick={() => fetchAnalysis(r.place_id)}
//                >
//                  {loadingAnalysis[r.place_id] ? 'Analiz yapılıyor...' : (placeAnalysis[r.place_id] ? 'Analizi Göster/Gizle' : 'Detaylı Analiz')}
//                </button>
//              </div>
//
//              {/* Analysis panel */}
//              {expandedPlace === r.place_id && placeAnalysis[r.place_id] && (
//                <div className="mt-2 p-3 bg-gray-50 rounded border">
//                  <div className="mb-2">
//                    <strong>Fiyat (pahalılık):</strong> {priceLevelText(placeAnalysis[r.place_id].price_assessment ?? r.price_level ?? null)}
//                  </div>
//
//                  <div className="mb-2">
//                    <strong>AI Özet:</strong>
//                    <p className="text-sm mt-1">{placeAnalysis[r.place_id].summary}</p>
//                  </div>
//
//                  {placeAnalysis[r.place_id].positives?.length > 0 && (
//                    <div className="mb-2">
//                      <strong>Olumlu (kısa):</strong>
//                      <ul className="list-disc ml-5 text-sm">
//                        {placeAnalysis[r.place_id].positives.map((p,i)=>(<li key={i}>{p}</li>))}
//                      </ul>
//                    </div>
//                  )}
//
//                  {placeAnalysis[r.place_id].negatives?.length > 0 && (
//                    <div className="mb-2">
//                      <strong>Olumsuz (kısa):</strong>
//                      <ul className="list-disc ml-5 text-sm">
//                        {placeAnalysis[r.place_id].negatives.map((n,i)=>(<li key={i}>{n}</li>))}
//                      </ul>
//                    </div>
//                  )}
//
//                  <div className="mb-2">
//                    <strong>Kaynak yorumlar (orijinal):</strong>
//                    <div className="max-h-48 overflow-y-auto text-sm mt-1">
//                      {placeReviews[r.place_id]?.length ? placeReviews[r.place_id].map((rev, idx)=>(
//                        <div key={idx} className="border-b py-1">
//                          <strong>{rev.author_name}</strong>: {rev.text}
//                        </div>
//                      )) : <div className="text-sm text-gray-500">Yorum yok</div>}
//                    </div>
//                  </div>
//                </div>
//              )}
//            </div>
//          ))}
//        </div>
//      </div>
//
//      {/* RIGHT COLUMN */}
//      <div className="w-96 flex flex-col gap-4 overflow-y-auto">
//        <h2 className="text-xl font-semibold">Rota Oluştur</h2>
//
//        <input className="w-full p-2 border rounded mb-2" placeholder="Rota ismi" value={routeName} onChange={e=>setRouteName(e.target.value)} />
//        <Reorder.Group axis="y" values={route} onReorder={setRoute}>
//          {route.map(item=>(
//            <Reorder.Item key={item.place_id} value={item} className="p-2 border rounded mb-2 flex justify-between items-center">
//              <span>{item.name}</span>
//              <div className="flex gap-2">
//                <a className="px-2 py-1 bg-blue-600 text-white rounded text-xs" target="_blank" rel="noreferrer"
//                   href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.name + ' ' + (item.address || ''))}`}>Aç</a>
//                <button className="px-2 py-1 bg-red-500 text-white rounded text-xs" onClick={()=>setRoute(route.filter(r=>r.place_id !== item.place_id))}>Sil</button>
//              </div>
//            </Reorder.Item>
//          ))}
//        </Reorder.Group>
//
//        <textarea className="w-full p-2 border rounded" rows={3} placeholder="Not" value={notes} onChange={e=>setNotes(e.target.value)} />
//
//        <div className="flex gap-2">
//          <button className="px-4 py-2 bg-green-600 text-white rounded" onClick={saveRoute}>Kaydet</button>
//          <button className="px-4 py-2 bg-purple-600 text-white rounded" onClick={openRouteInGoogle}>Rota Google Maps'te Aç</button>
//          <button className="px-4 py-2 bg-gray-500 text-white rounded" onClick={()=>{ setRoute([]); setNotes(''); setRouteName(''); }}>Rota Sıfırla</button>
//        </div>
//
//        <h2 className="text-xl font-semibold mt-4">Kaydedilen Rotalar</h2>
//        <div className="grid gap-2">
//          {savedRoutes.map(r => (
//            <div key={r.id} className="p-2 border rounded flex justify-between items-center">
//              <span>{r.title}</span>
//              <div className="flex gap-2">
//                <button className="px-2 py-1 bg-blue-600 text-white rounded text-xs" onClick={()=>{
//                  setRoute(r.stops || []); setNotes(r.notes || ''); setRouteName(r.title || '');
//                }}>Rota Getir</button>
//                <button className="px-2 py-1 bg-red-500 text-white rounded text-xs" onClick={()=>deleteSavedRoute(r.id)}>Sil</button>
//              </div>
//            </div>
//          ))}
//        </div>
//
//        <h2 className="text-xl font-semibold mt-4">Favoriler</h2>
//        <div className="grid gap-2">
//          {favorites.length === 0 && <div className="text-gray-500">Favori yok</div>}
//          {favorites.map(f => (
//            <div key={f.place_id} className="p-2 border rounded flex justify-between items-center">
//              <span>{f.name}</span>
//              <button className="px-2 py-1 bg-red-400 text-white rounded text-xs" onClick={()=>toggleFavorite(f)}>Çıkar</button>
//            </div>
//          ))}
//        </div>
//      </div>
//    </div>
//  );
//}

import React, { useState, useEffect } from "react";
import axios from "axios";
import { Reorder } from "framer-motion";

function Badge({ children, className = "" }) {
  return (
    <span className={`px-2 py-1 text-sm rounded bg-gray-200 text-gray-800 ${className}`}>
      {children}
    </span>
  );
}

export default function App() {
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("cafe");
  const [minRating, setMinRating] = useState(0);
  const [minReviews, setMinReviews] = useState(0);
  const [results, setResults] = useState([]);
  const [route, setRoute] = useState([]);
  const [sortOption, setSortOption] = useState("rating");
  const [notes, setNotes] = useState("");
  const [favorites, setFavorites] = useState([]);
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [routeName, setRouteName] = useState("");
  const [loadingAnalysis, setLoadingAnalysis] = useState({}); // { placeId: true/false }

  // --- Fetch saved routes ---
  async function fetchSavedRoutes() {
    try {
      const resp = await axios.get("http://localhost:4000/api/routes");
      setSavedRoutes(resp.data.routes || []);
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    fetchSavedRoutes();
  }, []);

  // --- Search ---
  async function searchLocation() {
    if (!location) return;
    try {
      const res = await axios.post("http://localhost:4000/api/search", {
        location,
        category,
        minRating,
        minReviews,
      });
      let data = res.data.results || [];

      if (sortOption === "rating")
        data = data.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      else if (sortOption === "reviews")
        data = data.sort((a, b) => (b.user_ratings_total || 0) - (a.user_ratings_total || 0));

      // initialize analysis field
      data = data.map((r) => ({ ...r, analysis: null }));

      setResults(data);
    } catch (err) {
      console.error(err);
      alert("Arama çalışırken hata oluştu");
    }
  }

  function addToRoute(place) {
    if (route.some((x) => x.place_id === place.place_id)) return;
    setRoute([...route, place]);
  }

  function toggleFavorite(place) {
    if (favorites.some((f) => f.place_id === place.place_id)) {
      setFavorites(favorites.filter((f) => f.place_id !== place.place_id));
    } else {
      setFavorites([...favorites, place]);
    }
  }

  async function saveRoute() {
    if (route.length === 0) return alert("Rota boş");
    if (!routeName) return alert("Rota ismi girin");

    try {
      const resp = await axios.post("http://localhost:4000/api/save-route", {
        routeName,
        stops: route,
        notes,
      });

      if (resp.data.success) {
        alert("Rota başarıyla kaydedildi!");
        setRoute([]);
        setRouteName("");
        fetchSavedRoutes();
      }
    } catch (err) {
      console.log(err);
      alert("Rota kaydedilemedi");
    }
  }

  function openRouteInGoogle() {
    if (route.length === 0) return alert("Rota boş");
    const baseUrl = "https://www.google.com/maps/dir/";
    const query = route.map((r) => encodeURIComponent(r.name + " " + (r.address || ""))).join("/");
    window.open(baseUrl + query, "_blank");
  }

  async function deleteSavedRoute(id) {
    try {
      await axios.delete(`http://localhost:4000/api/routes/${id}`);
      fetchSavedRoutes();
    } catch (err) {
      console.error(err);
    }
  }

  // --- Fetch analysis for a place ---
  async function fetchAnalysis(place) {
    if (place.analysis) return; // already fetched
    setLoadingAnalysis((prev) => ({ ...prev, [place.place_id]: true }));

    try {
      const res = await axios.get(`http://localhost:4000/api/analyze-place/${place.place_id}`);
      if (res.data.success) {
        const updated = { ...place, analysis: res.data.analysis, price_level: res.data.place.price_level };
        setResults((prev) => prev.map((r) => (r.place_id === place.place_id ? updated : r)));
      }
    } catch (err) {
      console.error(err);
      alert("Analiz alınamadı");
    } finally {
      setLoadingAnalysis((prev) => ({ ...prev, [place.place_id]: false }));
    }
  }

  return (
    <div className="p-6 h-screen flex gap-4">
      {/* --- Left Column: Search + Results --- */}
      <div className="flex-1 overflow-y-auto">
        <h1 className="text-3xl font-bold mb-4">DateFinder</h1>

        {/* Search */}
        <div className="mb-4 flex flex-col gap-2">
          <input
            className="p-2 border rounded w-full"
            placeholder="Konum gir (örn: Karaköy)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <button className="px-4 py-2 bg-blue-600 text-white rounded" onClick={searchLocation}>
            Ara
          </button>
        </div>

        {/* Category & Filters */}
        <div className="mb-4 flex flex-wrap gap-2 items-center">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="p-2 border rounded">
            <option value="cafe">Cafe</option>
            <option value="restaurant">Restaurant</option>
            <option value="bar">Bar</option>
            <option value="museum">Müze</option>
            <option value="patisserie">Pastane</option>
            <option value="scenic">Manzara / Deniz</option>
            <option value="romantic">Romantik</option>
          </select>

          <input
            type="number"
            min={0}
            max={5}
            step={0.1}
            placeholder="Min. Puan"
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="p-2 border rounded w-24"
          />
          <input
            type="number"
            min={0}
            placeholder="Min. Yorum"
            value={minReviews}
            onChange={(e) => setMinReviews(Number(e.target.value))}
            className="p-2 border rounded w-24"
          />

          <select
            value={sortOption}
            onChange={(e) => setSortOption(e.target.value)}
            className="p-2 border rounded"
          >
            <option value="rating">Puana Göre</option>
            <option value="reviews">Yorum Sayısına Göre</option>
          </select>
        </div>

        {/* Results */}
        <div className="grid gap-3">
          {results.map((r) => (
            <div key={r.place_id} className="p-3 border rounded flex flex-col gap-1">
              <div className="flex justify-between">
                <h2 className="font-semibold">{r.name}</h2>
                <button
                  onClick={() => toggleFavorite(r)}
                  className="px-2 py-1 bg-yellow-400 rounded text-xs"
                >
                  {favorites.some((f) => f.place_id === r.place_id) ? "Favorilerden Çıkar" : "Favorilere Ekle"}
                </button>
              </div>
              <div className="text-sm text-gray-700">{r.address}</div>
              <div className="flex gap-2 mt-1">
                <Badge>⭐ {r.rating || "N/A"}</Badge>
                <Badge>💬 {r.user_ratings_total || 0}</Badge>
                {r.price_level !== undefined && <Badge>💰{"$".repeat(r.price_level)}</Badge>}
              </div>

              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => addToRoute(r)}
                  className="px-3 py-1 bg-green-600 text-white rounded"
                >
                  Rota +
                </button>
                <button
                  onClick={() => fetchAnalysis(r)}
                  disabled={loadingAnalysis[r.place_id]}
                  className="px-3 py-1 bg-purple-600 text-white rounded text-xs"
                >
                  {loadingAnalysis[r.place_id] ? "Yükleniyor..." : "AI Analiz"}
                </button>
              </div>

              {r.analysis && (
                <div className="mt-2 p-2 border rounded bg-gray-50 text-sm">
                  <div><strong>Özet:</strong> {r.analysis.summary}</div>
                  {r.analysis.positives.length > 0 && <div><strong>Olumlu:</strong> {r.analysis.positives.join(", ")}</div>}
                  {r.analysis.negatives.length > 0 && <div><strong>Olumsuz:</strong> {r.analysis.negatives.join(", ")}</div>}
                  {r.analysis.price_assessment && <div><strong>Fiyat Değerlendirmesi:</strong> {r.analysis.price_assessment}</div>}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* --- Right Column: Route --- */}
      <div className="w-96 flex flex-col gap-4 overflow-y-auto">
        <h2 className="text-xl font-semibold">Rota Oluştur</h2>
        <input
          type="text"
          placeholder="Rota ismi girin"
          value={routeName}
          onChange={(e) => setRouteName(e.target.value)}
          className="w-full mb-2 p-2 border rounded"
        />

        <Reorder.Group axis="y" values={route} onReorder={setRoute} className="mb-2">
          {route.map((item) => (
            <Reorder.Item key={item.place_id} value={item} className="p-2 border rounded mb-1 flex justify-between items-center">
              <span>{item.name}</span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.name + " " + (item.address || ""))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-1 bg-blue-600 text-white rounded text-xs"
              >
                Aç
              </a>
            </Reorder.Item>
          ))}
        </Reorder.Group>

        <textarea
          className="w-full mb-2 p-2 border rounded"
          rows={3}
          placeholder="Not ekleyin..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <div className="flex gap-2 mb-4">
          <button onClick={saveRoute} className="px-4 py-2 bg-green-600 text-white rounded">
            Kaydet
          </button>
          <button onClick={openRouteInGoogle} className="px-4 py-2 bg-purple-600 text-white rounded">
            Rota Google Maps’te Aç
          </button>
        </div>

        <h2 className="text-xl font-semibold">Kaydedilen Rotalar</h2>
        <div className="grid gap-2 mb-4">
          {savedRoutes.map((r) => (
            <div key={r.id} className="p-2 border rounded flex justify-between items-center">
              <span>{r.title}</span>
              <button
                onClick={() => deleteSavedRoute(r.id)}
                className="px-2 py-1 bg-red-500 text-white rounded text-xs"
              >
                Sil
              </button>
            </div>
          ))}
        </div>

        <h2 className="text-xl font-semibold">Favoriler</h2>
        <div className="grid gap-2">
          {favorites.map((f) => (
            <div key={f.place_id} className="p-2 border rounded flex justify-between items-center">
              <span>{f.name}</span>
              <button
                onClick={() => toggleFavorite(f)}
                className="px-2 py-1 bg-red-400 text-white rounded text-xs"
              >
                Çıkar
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
