import React, { useState, useEffect, useMemo } from "react";
import { MotionConfig } from "framer-motion";
import * as api from "./api.js";
import { readShareHash } from "./shareRoute";
import { applyTheme } from "./themes";
import SearchPanel, { CATEGORIES } from "./components/SearchPanel.js";
import PlaceCard from "./components/PlaceCard.js";
import RoutePanel from "./components/RoutePanel.js";
import Collections from "./components/Collections.js";
import Backdrop from "./components/Backdrop.js";
import { stayMinutes, STAY_MIN, STAY_MAX } from "./evening.js";

const SORTERS = {
  rating: (a, b) => (b.rating || 0) - (a.rating || 0),
  reviews: (a, b) => (b.user_ratings_total || 0) - (a.user_ratings_total || 0),
  distance: (a, b) => (a.distance_m ?? Infinity) - (b.distance_m ?? Infinity),
};

// İlk ekranda önerilen semtler ve her birinin akşam karakteri
const SUGGESTED_DISTRICTS = [
  { name: "Karaköy", note: "Rıhtımda kahve, ara sokaklarda galeriler" },
  { name: "Moda", note: "Sahilde gün batımı, küçük barlar" },
  { name: "Kuzguncuk", note: "Ahşap evler arasında sakin bir yemek" },
  { name: "Bebek", note: "Boğaz kıyısında yürüyüş ve tatlı" },
  { name: "Cihangir", note: "Teraslar, yokuşlar, geç saat kahvesi" },
  { name: "Balat", note: "Renkli sokaklar, eski kafeler" },
];
const DEFAULT_START_TIME = "19:00";
const SOURCE_STORAGE_KEY = "datefinder.source";

function readStoredSource() {
  try {
    return localStorage.getItem(SOURCE_STORAGE_KEY) === "osm" ? "osm" : "google";
  } catch {
    return "google";
  }
}

export default function App() {
  const [filters, setFilters] = useState({ location: "", category: "cafe", minRating: 0, minReviews: 0 });
  const [source, setSource] = useState(readStoredSource); // "google" | "osm"
  const [providers, setProviders] = useState(null); // sunucuda hangi kaynaklar ayarlı
  const [sortOption, setSortOption] = useState("rating");
  const [results, setResults] = useState([]);
  const [lastSearch, setLastSearch] = useState(null); // { location, label, category, source }
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null); // { text, offerOsm }
  const [analyzing, setAnalyzing] = useState({}); // { placeId: true/false }

  const [route, setRoute] = useState([]);
  const [routeName, setRouteName] = useState("");
  const [notes, setNotes] = useState("");
  const [startTime, setStartTime] = useState(DEFAULT_START_TIME);
  // Başlangıç noktası isteğe bağlı. Boşsa yol tarifi o anki konumdan başlar.
  // start: { lat, lng, label, query } (yazılan adres) ya da { lat, lng, label, current: true } (konum)
  const [startText, setStartText] = useState("");
  const [start, setStart] = useState(null);
  const [startStatus, setStartStatus] = useState(null); // { loading } | { error }
  const [saving, setSaving] = useState(false);
  const [routeMessage, setRouteMessage] = useState(null); // { type: "ok" | "error", text }
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [favorites, setFavorites] = useState([]);

  const routeIds = useMemo(() => new Set(route.map((s) => s.place_id)), [route]);
  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.place_id)), [favorites]);

  // Filtre ve sıralama istemcide: değiştirince yeniden arama gerekmez.
  // OpenStreetMap'te puan/yorum olmadığı için o sonuçlar sadece uzaklığa göre sıralanır.
  const resultsFromGoogle = lastSearch?.source === "google";
  const visibleResults = useMemo(() => {
    if (!resultsFromGoogle) return [...results].sort(SORTERS.distance);
    return results
      .filter((p) => (p.rating || 0) >= filters.minRating && (p.user_ratings_total || 0) >= filters.minReviews)
      .sort(SORTERS[sortOption]);
  }, [results, resultsFromGoogle, filters.minRating, filters.minReviews, sortOption]);

  function changeSource(next) {
    setSource(next);
    try {
      localStorage.setItem(SOURCE_STORAGE_KEY, next);
    } catch {
      // gizli sekmede localStorage kapalı olabilir; seçim bu oturumda geçerli kalır
    }
  }

  async function refreshSavedRoutes() {
    try {
      setSavedRoutes(await api.getSavedRoutes());
    } catch (err) {
      console.warn(err);
    }
  }

  // Kaynakları ve bugünkü Google kullanımını sunucudan okur.
  async function refreshProviders() {
    try {
      const p = await api.getProviders();
      setProviders(p);
      return p;
    } catch (err) {
      console.warn(err);
      return null;
    }
  }

  useEffect(() => {
    refreshSavedRoutes();
    refreshProviders().then((p) => {
      if (p && !p.google) changeSource("osm"); // Google anahtarı yoksa tek seçenek OSM
    });
  }, []);

  async function handleSearch(location = filters.location, searchSource = source) {
    const query = location.trim();
    if (!query) return;
    setSearching(true);
    setSearchError(null);
    try {
      const data = await api.searchPlaces({ location: query, category: filters.category, source: searchSource });
      setResults(data.results || []);
      setLastSearch({
        location: query,
        label: data.origin?.label,
        category: filters.category,
        source: searchSource,
      });
    } catch (err) {
      console.warn(err);
      setSearchError({
        text: api.errorMessage(err, "Arama sırasında sunucu bir hata döndürdü."),
        offerOsm: searchSource === "google" && api.errorCode(err) === "GOOGLE_UNAVAILABLE",
      });
    } finally {
      setSearching(false);
      if (searchSource === "google") refreshProviders(); // kalan Google hakkını güncelle
    }
  }

  function retryWithOsm() {
    changeSource("osm");
    handleSearch(filters.location, "osm");
  }

  function searchSuggested(district) {
    setFilters((f) => ({ ...f, location: district }));
    handleSearch(district);
  }

  // Kalış süresi mekân türüne göre hesaplandığı için durağa arandığı kategoriyi ekler.
  function withCategory(place) {
    return place.category || !lastSearch ? place : { ...place, category: lastSearch.category };
  }

  function addToRoute(place) {
    setRouteMessage(null);
    setRoute((prev) => (prev.some((x) => x.place_id === place.place_id) ? prev : [...prev, withCategory(place)]));
  }

  function changeStartText(text) {
    setStartText(text);
    setStartStatus(null);
    if (start?.current) setStart(null); // adres yazmak konumun yerine geçer
  }

  async function resolveStart() {
    const query = startText.trim();
    if (!query) {
      if (!start?.current) setStart(null);
      setStartStatus(null);
      return;
    }
    if (start?.query === query) return;
    setStartStatus({ loading: true });
    try {
      const place = await api.geocode(query);
      setStart({ ...place, query });
      setStartStatus(null);
    } catch (err) {
      console.warn(err);
      setStart(null);
      setStartStatus({ error: api.errorMessage(err, "Bu adres bulunamadı.") });
    }
  }

  // Tarayıcıdan o anki konumu ister (izin penceresi sadece bu butona basınca açılır).
  function useMyLocation() {
    if (!navigator.geolocation) {
      setStartStatus({ error: "Tarayıcın konum paylaşmayı desteklemiyor. Bir adres yazabilirsin." });
      return;
    }
    setStartStatus({ loading: true });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setStartText("");
        setStart({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "Konumun", current: true });
        setStartStatus(null);
      },
      () => setStartStatus({ error: "Konum alınamadı. Tarayıcıda konum iznini kontrol et ya da bir adres yaz." }),
      { timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  }

  // Durağın kalış süresini delta dakika kadar değiştirir (15 dk – 4 sa arası).
  function changeStay(place, delta) {
    setRoute((prev) =>
      prev.map((x) =>
        x.place_id === place.place_id
          ? { ...x, stay_min: Math.min(STAY_MAX, Math.max(STAY_MIN, stayMinutes(x) + delta)) }
          : x
      )
    );
  }

  // Bu durağa nasıl gidileceği: walk | transit | drive
  function changeLegMode(place, mode) {
    setRoute((prev) => prev.map((x) => (x.place_id === place.place_id ? { ...x, leg_mode: mode } : x)));
  }

  function removeFromRoute(place) {
    setRoute((prev) => prev.filter((x) => x.place_id !== place.place_id));
  }

  function toggleFavorite(place) {
    setFavorites((prev) =>
      prev.some((f) => f.place_id === place.place_id)
        ? prev.filter((f) => f.place_id !== place.place_id)
        : [...prev, withCategory(place)]
    );
  }

  async function handleSaveRoute() {
    if (route.length < 2) return setRouteMessage({ type: "error", text: "Kaydetmek için en az 2 durak ekle." });
    if (!routeName.trim()) return setRouteMessage({ type: "error", text: "Kaydetmeden önce rotaya bir isim ver." });

    setSaving(true);
    try {
      const data = await api.saveRoute({
        routeName: routeName.trim(),
        stops: route,
        notes,
        startTime,
        start: start && !start.current ? start : null, // o anki konum kaydedilmez
      });
      if (data.success) {
        setRouteMessage({ type: "ok", text: `“${data.route.title}” kaydedildi.` });
        setRoute([]);
        setRouteName("");
        setNotes("");
        refreshSavedRoutes();
      }
    } catch (err) {
      console.warn(err);
      setRouteMessage({ type: "error", text: `Rota kaydedilemedi. ${api.errorMessage(err, "")}`.trim() });
    } finally {
      setSaving(false);
    }
  }

  // Sayfa seçili kategorinin temasına bürünür (renkler ve başlık yazı tipi)
  useEffect(() => {
    applyTheme(filters.category);
  }, [filters.category]);

  // Mobilde "Rotaya git" düğmesi, rota paneli zaten ekrandayken gizlenir (alttaki düğmeleri örtmesin)
  const [routeInView, setRouteInView] = useState(false);
  useEffect(() => {
    const panel = document.getElementById("rota");
    if (!panel || typeof IntersectionObserver !== "function") return undefined;
    const observer = new IntersectionObserver(([entry]) => setRouteInView(entry.isIntersecting));
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  // Paylaşılan link: .../#rota=... açılınca rota panele yüklenir, link adres çubuğundan silinir
  useEffect(() => {
    async function openShared() {
      const shared = await readShareHash(window.location.hash);
      if (!shared) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setRoute(shared.route);
      setRouteName(shared.routeName || "");
      setNotes("");
      setStartTime(shared.startTime || DEFAULT_START_TIME);
      setStart(shared.start);
      setStartText(shared.start?.query || "");
      setStartStatus(null);
      setRouteMessage({ type: "ok", text: "Paylaşılan rota açıldı. Kaydedersen senin rotaların arasına eklenir." });
    }
    openShared();
    window.addEventListener("hashchange", openShared);
    return () => window.removeEventListener("hashchange", openShared);
  }, []);

  function loadSavedRoute(saved) {
    setRoute(saved.stops);
    setRouteName(saved.title);
    setNotes(saved.notes || "");
    setStartTime(saved.startTime || DEFAULT_START_TIME);
    setStart(saved.start || null);
    setStartText(saved.start?.query || "");
    setStartStatus(null);
    setRouteMessage({ type: "ok", text: `“${saved.title}” yüklendi. Değişiklikler yeni rota olarak kaydedilir.` });
  }

  async function handleDeleteRoute(saved) {
    try {
      await api.deleteRoute(saved.id);
      refreshSavedRoutes();
    } catch (err) {
      console.warn(err);
      setRouteMessage({ type: "error", text: "Rota silinemedi." });
    }
  }

  function patchResult(placeId, patch) {
    setResults((prev) => prev.map((r) => (r.place_id === placeId ? { ...r, ...patch } : r)));
  }

  async function handleAnalyze(place) {
    if (place.analysis) return;
    setAnalyzing((prev) => ({ ...prev, [place.place_id]: true }));
    patchResult(place.place_id, { analysisError: "" });
    try {
      const data = await api.analyzePlace(place.place_id);
      if (data.success) {
        const p = data.place;
        patchResult(place.place_id, {
          analysis: data.analysis,
          price_level: p.price_level,
          details: {
            maps_url: p.maps_url,
            reservable: p.reservable,
            serves: p.serves || [],
            takeout: p.takeout,
            delivery: p.delivery,
            editorial_summary: p.editorial_summary,
          },
        });
      }
    } catch (err) {
      console.warn(err);
      patchResult(place.place_id, { analysisError: `Yorumlar özetlenemedi. ${api.errorMessage(err, "")}`.trim() });
    } finally {
      setAnalyzing((prev) => ({ ...prev, [place.place_id]: false }));
      refreshProviders();
    }
  }

  const categoryNoun = lastSearch && CATEGORIES.find((c) => c.value === lastSearch.category)?.noun;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-paper text-ink font-sans lg:grid lg:grid-cols-[minmax(0,1fr)_26rem]">
        <Backdrop theme={filters.category} />
        <main className="relative z-10 px-5 sm:px-10 pt-8 pb-24 sm:pt-12 lg:pb-12 lg:h-screen lg:overflow-y-auto">
          <div className="max-w-3xl">
            <header>
              <h1 className="font-display text-5xl sm:text-6xl leading-none">DateFinder</h1>
              <p className="mt-3 text-lg text-ink/70 max-w-md">
                Bir semt yaz, çevresindeki mekânlardan akşamın rotasını kur.
              </p>
            </header>

            <SearchPanel
              filters={filters}
              onChange={setFilters}
              source={source}
              onSourceChange={changeSource}
              providers={providers}
              sortOption={sortOption}
              onSortChange={setSortOption}
              onSearch={() => handleSearch()}
              loading={searching}
            />

            <section aria-label="Sonuçlar" aria-busy={searching} className="mt-10">
              {searchError && (
                <div role="alert" className="mb-6 border-l-2 border-nar pl-4">
                  <p className="text-nar-dark">Arama yapılamadı. {searchError.text}</p>
                  {searchError.offerOsm && (
                    <button
                      type="button"
                      onClick={retryWithOsm}
                      className="mt-2 px-4 py-1.5 rounded-full text-sm font-semibold border-2 border-bogaz text-bogaz hover:bg-bogaz hover:text-white"
                    >
                      OpenStreetMap ile ara
                    </button>
                  )}
                </div>
              )}

              {!lastSearch && !searchError && (
                <div>
                  <p className="text-ink/70">Nereden başlayacağını bilmiyorsan bir semt seç:</p>
                  <ul className="mt-4 grid sm:grid-cols-2 gap-x-10 border-t border-mist">
                    {SUGGESTED_DISTRICTS.map((d) => (
                      <li key={d.name} className="border-b border-mist">
                        <button
                          type="button"
                          onClick={() => searchSuggested(d.name)}
                          className="group w-full text-left py-4"
                        >
                          <span className="block font-display text-3xl leading-tight text-ink group-hover:text-nar">
                            {d.name}
                          </span>
                          <span className="block mt-1 text-sm text-ink/60">{d.note}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {lastSearch && (
                <>
                  <h2 className="text-sm text-ink/60">
                    {lastSearch.label || lastSearch.location} çevresinde {visibleResults.length} {categoryNoun}
                    {results.length !== visibleResults.length && ` (filtreler ${results.length - visibleResults.length} mekânı gizliyor)`}
                    {!resultsFromGoogle && ", yakından uzağa"}
                  </h2>
                  {!resultsFromGoogle && (
                    <p className="text-xs text-ink/50 mt-1">
                      Veriler ©{" "}
                      <a
                        href="https://www.openstreetmap.org/copyright"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        OpenStreetMap katkıcıları
                      </a>
                      . Puan ve yorum bilgisi yok.
                    </p>
                  )}
                  {resultsFromGoogle && (
                    <p className="text-xs text-ink/50 mt-1">Mekân bilgileri ve yorumlar: Google Haritalar.</p>
                  )}
                  {visibleResults.length === 0 ? (
                    <p className="mt-4 text-ink/70">
                      {results.length === 0
                        ? "Bu semtte bu türde mekân bulunamadı. Başka bir tür ya da yakındaki bir semti dene."
                        : "Bu filtrelere uyan mekân yok. Puan ya da yorum sınırını düşürmeyi dene."}
                    </p>
                  ) : (
                    <ul className="divide-y divide-mist border-t border-mist mt-3">
                      {visibleResults.map((place) => (
                        <PlaceCard
                          key={place.place_id}
                          place={place}
                          isFavorite={favoriteIds.has(place.place_id)}
                          inRoute={routeIds.has(place.place_id)}
                          onToggleFavorite={toggleFavorite}
                          onAddToRoute={addToRoute}
                          onAnalyze={handleAnalyze}
                          analyzing={!!analyzing[place.place_id]}
                        />
                      ))}
                    </ul>
                  )}
                </>
              )}
            </section>
          </div>
        </main>

        {/* Mobilde rota paneli sayfanın sonunda; durak varken oraya kısa yol */}
        {route.length > 0 && !routeInView && (
          <a
            href="#rota"
            className="lg:hidden fixed bottom-4 right-4 z-20 px-5 py-3 rounded-full bg-ink text-paper font-semibold shadow-lg"
          >
            Rotaya git ({route.length} durak)
          </a>
        )}

        <aside id="rota" className="relative z-10 on-ink bg-ink text-paper px-6 sm:px-8 py-8 sm:py-12 lg:h-screen lg:overflow-y-auto">
          <RoutePanel
            route={route}
            onReorder={setRoute}
            onRemove={removeFromRoute}
            onStayChange={changeStay}
            onLegModeChange={changeLegMode}
            startTime={startTime}
            onStartTimeChange={setStartTime}
            start={start}
            startText={startText}
            startStatus={startStatus}
            onStartTextChange={changeStartText}
            onStartResolve={resolveStart}
            onUseMyLocation={useMyLocation}
            routeName={routeName}
            onRouteNameChange={setRouteName}
            notes={notes}
            onNotesChange={setNotes}
            onSave={handleSaveRoute}
            saving={saving}
            message={routeMessage}
          />
          <Collections
            savedRoutes={savedRoutes}
            favorites={favorites}
            routeIds={routeIds}
            onLoadRoute={loadSavedRoute}
            onDeleteRoute={handleDeleteRoute}
            onAddToRoute={addToRoute}
            onRemoveFavorite={toggleFavorite}
          />
        </aside>
      </div>
    </MotionConfig>
  );
}
