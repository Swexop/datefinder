import React from "react";
import { Reorder } from "framer-motion";

function mapsQuery(place) {
  return encodeURIComponent(place.name + " " + (place.address || ""));
}

export default function RoutePanel({
  route,
  onReorder,
  onRemove,
  routeName,
  onRouteNameChange,
  notes,
  onNotesChange,
  onSave,
  saving,
  message,
}) {
  function openInGoogleMaps() {
    window.open("https://www.google.com/maps/dir/" + route.map(mapsQuery).join("/"), "_blank", "noopener");
  }

  return (
    <section aria-label="Akşamın rotası">
      <label>
        <span className="block text-sm text-paper/60">Akşamın rotası</span>
        <input
          type="text"
          placeholder="Bu akşama bir isim ver"
          value={routeName}
          onChange={(e) => onRouteNameChange(e.target.value)}
          className="mt-1 w-full bg-transparent font-display text-2xl xl:text-3xl leading-tight text-paper placeholder:text-paper/30 border-b border-paper/20 pb-2 focus:outline-none focus-visible:border-lamp"
        />
      </label>

      {route.length === 0 ? (
        <p className="mt-6 text-paper/70 leading-relaxed">
          Soldaki listeden <strong className="text-paper">Rotaya ekle</strong> ile durak ekle. Durakları sürükleyerek
          sıralayabilirsin.
        </p>
      ) : (
        <Reorder.Group as="ol" axis="y" values={route} onReorder={onReorder} className="route-thread mt-6 space-y-3">
          {route.map((stop, i) => (
            <Reorder.Item
              key={stop.place_id}
              value={stop}
              className="relative flex items-start gap-3 cursor-grab active:cursor-grabbing"
            >
              <span
                className="relative z-10 shrink-0 w-8 h-8 rounded-full bg-nar text-white text-sm font-bold grid place-items-center"
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <div className="flex-1 min-w-0 pt-1">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery(stop)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-paper hover:underline decoration-lamp underline-offset-4"
                >
                  {stop.name}
                </a>
                {stop.address && <p className="text-sm text-paper/55 truncate">{stop.address}</p>}
              </div>
              <button
                type="button"
                onClick={() => onRemove(stop)}
                aria-label={`${stop.name} rotadan çıkar`}
                className="shrink-0 w-8 h-8 rounded-full text-paper/50 hover:text-paper hover:bg-dusk text-xl leading-none"
              >
                ×
              </button>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      )}

      <label className="block mt-6">
        <span className="block text-sm text-paper/60 mb-1">Notlar</span>
        <textarea
          rows={3}
          placeholder="Rezervasyon saati, giyim, hediye…"
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          className="w-full rounded-lg bg-dusk text-paper placeholder:text-paper/30 p-3 focus:outline-none"
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="px-5 py-2.5 rounded-full bg-nar text-white font-semibold hover:bg-nar-dark disabled:opacity-60"
        >
          {saving ? "Kaydediliyor…" : "Rotayı kaydet"}
        </button>
        <button
          type="button"
          onClick={openInGoogleMaps}
          disabled={route.length === 0}
          className="px-5 py-2.5 rounded-full border border-paper/30 text-paper font-medium hover:border-paper disabled:opacity-40"
        >
          Google Maps'te aç
        </button>
      </div>

      <p aria-live="polite" className={`mt-3 text-sm min-h-[1.25rem] ${message?.type === "error" ? "text-lamp" : "text-paper/80"}`}>
        {message?.text}
      </p>
    </section>
  );
}
