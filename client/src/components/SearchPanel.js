import React from "react";

const CATEGORIES = [
  { value: "cafe", label: "Cafe" },
  { value: "restaurant", label: "Restaurant" },
  { value: "bar", label: "Bar" },
  { value: "museum", label: "Müze" },
  { value: "patisserie", label: "Pastane" },
  { value: "scenic", label: "Manzara / Deniz" },
  { value: "romantic", label: "Romantik" },
];

export default function SearchPanel({ filters, onChange, sortOption, onSortChange, onSearch, loading }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });
  const setNumber = (key) => (e) => onChange({ ...filters, [key]: Number(e.target.value) });

  return (
    <>
      <form
        className="mb-4 flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
      >
        <input
          className="p-2 border rounded w-full"
          placeholder="Konum gir (örn: Karaköy)"
          value={filters.location}
          onChange={set("location")}
        />
        <button type="submit" disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-60">
          {loading ? "Aranıyor..." : "Ara"}
        </button>
      </form>

      <div className="mb-4 flex flex-wrap gap-2 items-center">
        <select value={filters.category} onChange={set("category")} className="p-2 border rounded">
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <input
          type="number"
          min={0}
          max={5}
          step={0.1}
          placeholder="Min. Puan"
          value={filters.minRating}
          onChange={setNumber("minRating")}
          className="p-2 border rounded w-24"
        />
        <input
          type="number"
          min={0}
          placeholder="Min. Yorum"
          value={filters.minReviews}
          onChange={setNumber("minReviews")}
          className="p-2 border rounded w-24"
        />

        <select value={sortOption} onChange={(e) => onSortChange(e.target.value)} className="p-2 border rounded">
          <option value="rating">Puana Göre</option>
          <option value="reviews">Yorum Sayısına Göre</option>
        </select>
      </div>
    </>
  );
}
