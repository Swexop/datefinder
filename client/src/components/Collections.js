import React, { useState } from "react";

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long" });

function SavedRoutes({ routes, onLoad, onDelete }) {
  const [confirmingId, setConfirmingId] = useState(null);

  if (routes.length === 0) {
    return <p className="text-paper/60">Kaydettiğin rotalar burada listelenir.</p>;
  }

  return (
    <ul className="divide-y divide-paper/10">
      {routes.map((r) => (
        <li key={r.id} className="py-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate">{r.title}</p>
            <p className="text-sm text-paper/55">
              {r.stops.length} durak
              {r.createdAt && `, ${dateFormat.format(new Date(r.createdAt))}`}
            </p>
          </div>
          {confirmingId === r.id ? (
            <>
              <button type="button" onClick={() => onDelete(r)} className="text-sm font-semibold text-lamp">
                Evet, sil
              </button>
              <button type="button" onClick={() => setConfirmingId(null)} className="text-sm text-paper/60">
                Vazgeç
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => onLoad(r)} className="text-sm font-semibold text-paper hover:text-lamp">
                Aç
              </button>
              <button type="button" onClick={() => setConfirmingId(r.id)} className="text-sm text-paper/50 hover:text-paper">
                Sil
              </button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function Favorites({ favorites, routeIds, onAddToRoute, onRemove }) {
  if (favorites.length === 0) {
    return <p className="text-paper/60">Mekânların yanındaki kalple favori ekleyebilirsin.</p>;
  }

  return (
    <ul className="divide-y divide-paper/10">
      {favorites.map((f) => (
        <li key={f.place_id} className="py-3 flex items-center gap-3">
          <p className="flex-1 min-w-0 font-semibold truncate">{f.name}</p>
          {!routeIds.has(f.place_id) && (
            <button type="button" onClick={() => onAddToRoute(f)} className="text-sm font-semibold text-paper hover:text-lamp">
              Rotaya ekle
            </button>
          )}
          <button type="button" onClick={() => onRemove(f)} className="text-sm text-paper/50 hover:text-paper">
            Çıkar
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function Collections({ savedRoutes, favorites, routeIds, onLoadRoute, onDeleteRoute, onAddToRoute, onRemoveFavorite }) {
  const [tab, setTab] = useState("routes");
  const tabs = [
    ["routes", `Kayıtlı rotalar (${savedRoutes.length})`],
    ["favorites", `Favoriler (${favorites.length})`],
  ];

  return (
    <section className="mt-10 pt-6 border-t border-paper/15">
      <div role="tablist" aria-label="Kayıtlar" className="flex gap-5 mb-2">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={`pb-1 text-sm font-semibold border-b-2 ${
              tab === id ? "text-paper border-lamp" : "text-paper/50 border-transparent hover:text-paper/80"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "routes" ? (
          <SavedRoutes routes={savedRoutes} onLoad={onLoadRoute} onDelete={onDeleteRoute} />
        ) : (
          <Favorites favorites={favorites} routeIds={routeIds} onAddToRoute={onAddToRoute} onRemove={onRemoveFavorite} />
        )}
      </div>
    </section>
  );
}
