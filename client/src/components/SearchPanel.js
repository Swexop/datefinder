import React from "react";

export const CATEGORIES = [
  { value: "cafe", label: "Kafe", noun: "kafe" },
  { value: "restaurant", label: "Restoran", noun: "restoran" },
  { value: "bar", label: "Bar", noun: "bar" },
  { value: "patisserie", label: "Pastane", noun: "pastane" },
  { value: "museum", label: "Müze", noun: "müze" },
  { value: "cinema", label: "Sinema", noun: "sinema" },
  { value: "theater", label: "Tiyatro", noun: "tiyatro ve sahne" },
  { value: "scenic", label: "Manzara", noun: "manzaralı mekân" },
  { value: "romantic", label: "Romantik", noun: "romantik mekân" },
];

const RATING_OPTIONS = [
  { value: 0, label: "Tüm puanlar" },
  { value: 4, label: "4 ve üzeri" },
  { value: 4.5, label: "4,5 ve üzeri" },
];

const REVIEW_OPTIONS = [
  { value: 0, label: "Tüm yorum sayıları" },
  { value: 50, label: "50+ yorum" },
  { value: 200, label: "200+ yorum" },
  { value: 1000, label: "1000+ yorum" },
];

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`px-4 py-1.5 rounded-full text-sm font-medium border ${
        active ? "bg-ink text-paper border-ink" : "border-mist text-ink/80 hover:border-ink/40"
      }`}
    >
      {children}
    </button>
  );
}

function FilterSelect({ label, value, options, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm text-ink/70">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="bg-transparent border-b border-mist py-1 pr-1 text-ink font-medium cursor-pointer"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const SOURCES = [
  { value: "google", label: "Google", hint: "Puan, yorum ve AI özeti" },
  { value: "osm", label: "OpenStreetMap", hint: "Ücretsiz, puan ve yorum yok" },
];

// Bugün kalan Google hakkı. Bir arama hem konum hem mekân hakkı harcar, yorum özeti sadece mekân hakkı.
function GoogleAllowance({ usage }) {
  if (!usage) return null;
  // Sınır kapalıysa (limit null) sadece bugünkü kullanımı göster.
  if (usage.places.limit === null && usage.geocode.limit === null) {
    return (
      <span className="block text-xs text-ink/60 mt-0.5">
        Günlük sınır kapalı, bugün {usage.places.used} mekân isteği
      </span>
    );
  }
  const left = ({ used, limit }) => (limit === null ? Infinity : Math.max(0, limit - used));
  const placesLeft = left(usage.places);
  const searchesLeft = Math.min(placesLeft, left(usage.geocode));
  if (placesLeft === Infinity) {
    // Sadece konum sınırı açık
    return <span className="block text-xs text-bogaz mt-0.5">Bugün kalan: {searchesLeft} arama</span>;
  }
  if (placesLeft === 0) {
    return <span className="block text-xs font-medium text-nar-dark mt-0.5">Bugünkü sınır doldu</span>;
  }
  return (
    <span className="block text-xs text-bogaz mt-0.5">
      Bugün kalan: {searchesLeft} arama ya da {placesLeft} yorum özeti
    </span>
  );
}

function SourcePicker({ source, onChange, providers }) {
  return (
    <fieldset className="mt-4">
      <legend className="sr-only">Veri kaynağı</legend>
      <div className="flex flex-wrap gap-2">
        {SOURCES.map((s) => {
          const unavailable = s.value === "google" && providers && !providers.google;
          const active = source === s.value;
          return (
            <label
              key={s.value}
              className={`flex items-start gap-2 px-3 py-2 rounded-lg border cursor-pointer ${
                active ? "border-ink bg-white/60" : "border-mist"
              } ${unavailable ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              <input
                type="radio"
                name="source"
                value={s.value}
                checked={active}
                disabled={unavailable}
                onChange={() => onChange(s.value)}
                className="mt-1 accent-nar"
              />
              <span>
                <span className="block text-sm font-semibold">{s.label}</span>
                <span className="block text-xs text-ink/60">
                  {unavailable ? "Sunucuda GOOGLE_API_KEY yok" : s.hint}
                </span>
                {s.value === "google" && !unavailable && <GoogleAllowance usage={providers?.googleUsage} />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function SearchPanel({
  filters,
  onChange,
  source,
  onSourceChange,
  providers,
  sortOption,
  onSortChange,
  onSearch,
  loading,
}) {
  const update = (patch) => onChange({ ...filters, ...patch });
  const isGoogle = source === "google";

  return (
    <section aria-label="Arama" className="mt-8">
      <form
        className="flex flex-col sm:flex-row sm:items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
      >
        <label className="flex-1">
          <span className="block text-sm text-ink/70 mb-1">Nerede buluşuyorsunuz?</span>
          <input
            className="w-full bg-transparent border-b-2 border-ink py-2 text-2xl placeholder:text-ink/30 focus:outline-none focus-visible:border-nar"
            placeholder="Karaköy, Moda, Kuzguncuk…"
            value={filters.location}
            onChange={(e) => update({ location: e.target.value })}
          />
        </label>
        <button
          type="submit"
          disabled={loading || !filters.location.trim()}
          className="px-6 py-3 rounded-full bg-nar text-white font-semibold hover:bg-nar-dark disabled:opacity-50"
        >
          {loading ? "Aranıyor…" : "Mekânları bul"}
        </button>
      </form>

      <SourcePicker source={source} onChange={onSourceChange} providers={providers} />

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Mekân türü">
        {CATEGORIES.map((c) => (
          <Chip key={c.value} active={filters.category === c.value} onClick={() => update({ category: c.value })}>
            {c.label}
          </Chip>
        ))}
      </div>

      {isGoogle && (
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <FilterSelect
          label="En düşük puan"
          value={filters.minRating}
          options={RATING_OPTIONS}
          onChange={(v) => update({ minRating: v })}
        />
        <FilterSelect
          label="En az yorum sayısı"
          value={filters.minReviews}
          options={REVIEW_OPTIONS}
          onChange={(v) => update({ minReviews: v })}
        />
        <div className="flex items-center gap-1 text-sm sm:ml-auto" role="group" aria-label="Sıralama">
          <span className="text-ink/60 mr-1">Sırala:</span>
          {[
            ["rating", "Puan"],
            ["reviews", "Yorum sayısı"],
            ["distance", "Uzaklık"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={sortOption === value}
              onClick={() => onSortChange(value)}
              className={`px-2 py-0.5 rounded ${
                sortOption === value ? "text-ink font-semibold underline decoration-nar decoration-2 underline-offset-4" : "text-ink/60"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      )}
    </section>
  );
}
