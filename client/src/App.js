import React, { useState, useEffect, useMemo } from "react";
import * as api from "./api.js";
import SearchPanel from "./components/SearchPanel.js";
import PlaceCard from "./components/PlaceCard.js";
import RoutePanel from "./components/RoutePanel.js";
import NamedList from "./components/NamedList.js";

const SORTERS = {
  rating: (a, b) => (b.rating || 0) - (a.rating || 0),
  reviews: (a, b) => (b.user_ratings_total || 0) - (a.user_ratings_total || 0),
};

export default function App() {
  const [filters, setFilters] = useState({ location: "", category: "cafe", minRating: 0, minReviews: 0 });
  const [sortOption, setSortOption] = useState("rating");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [analyzing, setAnalyzing] = useState({}); // { placeId: true/false }

  const [route, setRoute] = useState([]);
  const [routeName, setRouteName] = useState("");
  const [notes, setNotes] = useState("");
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [favorites, setFavorites] = useState([]);

  // Sıralama seçeneği değişince sonuçlar yeniden aramaya gerek kalmadan sıralanır.
  const sortedResults = useMemo(() => [...results].sort(SORTERS[sortOption]), [results, sortOption]);

  async function refreshSavedRoutes() {
    try {
      setSavedRoutes(await api.getSavedRoutes());
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    refreshSavedRoutes();
  }, []);

  async function handleSearch() {
    if (!filters.location) return;
    setSearching(true);
    try {
      setResults(await api.searchPlaces(filters));
    } catch (err) {
      console.error(err);
      alert("Arama çalışırken hata oluştu");
    } finally {
      setSearching(false);
    }
  }

  function addToRoute(place) {
    setRoute((prev) => (prev.some((x) => x.place_id === place.place_id) ? prev : [...prev, place]));
  }

  function toggleFavorite(place) {
    setFavorites((prev) =>
      prev.some((f) => f.place_id === place.place_id)
        ? prev.filter((f) => f.place_id !== place.place_id)
        : [...prev, place]
    );
  }

  async function handleSaveRoute() {
    if (route.length < 2) return alert("Rota için en az 2 durak ekleyin");
    if (!routeName) return alert("Rota ismi girin");

    try {
      const data = await api.saveRoute({ routeName, stops: route, notes });
      if (data.success) {
        alert("Rota başarıyla kaydedildi!");
        setRoute([]);
        setRouteName("");
        setNotes("");
        refreshSavedRoutes();
      }
    } catch (err) {
      console.error(err);
      alert("Rota kaydedilemedi");
    }
  }

  async function handleDeleteRoute(savedRoute) {
    try {
      await api.deleteRoute(savedRoute.id);
      refreshSavedRoutes();
    } catch (err) {
      console.error(err);
    }
  }

  async function handleAnalyze(place) {
    if (place.analysis) return; // zaten alındı
    setAnalyzing((prev) => ({ ...prev, [place.place_id]: true }));
    try {
      const data = await api.analyzePlace(place.place_id);
      if (data.success) {
        setResults((prev) =>
          prev.map((r) =>
            r.place_id === place.place_id ? { ...r, analysis: data.analysis, price_level: data.place.price_level } : r
          )
        );
      }
    } catch (err) {
      console.error(err);
      alert("Analiz alınamadı");
    } finally {
      setAnalyzing((prev) => ({ ...prev, [place.place_id]: false }));
    }
  }

  return (
    <div className="p-6 h-screen flex gap-4">
      {/* Sol sütun: arama ve sonuçlar */}
      <div className="flex-1 overflow-y-auto">
        <h1 className="text-3xl font-bold mb-4">DateFinder</h1>

        <SearchPanel
          filters={filters}
          onChange={setFilters}
          sortOption={sortOption}
          onSortChange={setSortOption}
          onSearch={handleSearch}
          loading={searching}
        />

        <div className="grid gap-3">
          {sortedResults.map((place) => (
            <PlaceCard
              key={place.place_id}
              place={place}
              isFavorite={favorites.some((f) => f.place_id === place.place_id)}
              onToggleFavorite={toggleFavorite}
              onAddToRoute={addToRoute}
              onAnalyze={handleAnalyze}
              analyzing={!!analyzing[place.place_id]}
            />
          ))}
        </div>
      </div>

      {/* Sağ sütun: rota, kayıtlı rotalar, favoriler */}
      <div className="w-96 flex flex-col gap-4 overflow-y-auto">
        <RoutePanel
          route={route}
          onReorder={setRoute}
          routeName={routeName}
          onRouteNameChange={setRouteName}
          notes={notes}
          onNotesChange={setNotes}
          onSave={handleSaveRoute}
        />

        <NamedList
          title="Kaydedilen Rotalar"
          items={savedRoutes}
          getKey={(r) => r.id}
          getLabel={(r) => r.title}
          actionLabel="Sil"
          actionClassName="bg-red-500"
          onAction={handleDeleteRoute}
        />

        <NamedList
          title="Favoriler"
          items={favorites}
          getKey={(f) => f.place_id}
          getLabel={(f) => f.name}
          actionLabel="Çıkar"
          actionClassName="bg-red-400"
          onAction={toggleFavorite}
        />
      </div>
    </div>
  );
}
