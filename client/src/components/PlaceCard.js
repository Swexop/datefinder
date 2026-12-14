import React from "react";

const numberFormat = new Intl.NumberFormat("tr-TR");

function HeartIcon({ filled }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path
        d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Analysis({ analysis }) {
  return (
    <div className="mt-4 border-l-2 border-bogaz pl-4 text-[15px] leading-relaxed max-w-2xl">
      <p>{analysis.summary}</p>
      {(analysis.positives.length > 0 || analysis.negatives.length > 0) && (
        <div className="mt-3 grid sm:grid-cols-2 gap-4">
          {analysis.positives.length > 0 && (
            <div>
              <h4 className="font-semibold text-bogaz">Sevilenler</h4>
              <ul className="mt-1 list-disc pl-5 text-ink/80">
                {analysis.positives.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          {analysis.negatives.length > 0 && (
            <div>
              <h4 className="font-semibold text-nar">Şikâyetler</h4>
              <ul className="mt-1 list-disc pl-5 text-ink/80">
                {analysis.negatives.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {analysis.price_assessment && (
        <p className="mt-3 text-ink/80">
          <span className="font-semibold text-ink">Fiyat: </span>
          {analysis.price_assessment}
        </p>
      )}
    </div>
  );
}

export default function PlaceCard({ place, isFavorite, inRoute, onToggleFavorite, onAddToRoute, onAnalyze, analyzing }) {
  const openNow = place.opening_hours?.open_now;

  return (
    <li className="py-5">
      <div className="flex gap-4 items-start">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold leading-snug">{place.name}</h3>
          <p className="text-sm text-ink/60">{place.address}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span>
              <span className="text-lamp" aria-hidden="true">★ </span>
              <span className="font-semibold">{place.rating ? place.rating.toLocaleString("tr-TR") : "Puan yok"}</span>
            </span>
            <span className="text-ink/70">{numberFormat.format(place.user_ratings_total || 0)} yorum</span>
            {place.price_level > 0 && (
              <span className="text-ink/70" aria-label={`Fiyat seviyesi ${place.price_level}/4`}>
                {"₺".repeat(place.price_level)}
              </span>
            )}
            {openNow === true && <span className="text-bogaz font-medium">Şu an açık</span>}
            {openNow === false && <span className="text-ink/50">Şu an kapalı</span>}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleFavorite(place)}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? `${place.name} favorilerden çıkar` : `${place.name} favorilere ekle`}
          className={`p-2 rounded-full ${isFavorite ? "text-nar" : "text-ink/40 hover:text-nar"}`}
        >
          <HeartIcon filled={isFavorite} />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onAddToRoute(place)}
          disabled={inRoute}
          className="px-4 py-1.5 rounded-full text-sm font-semibold border-2 border-nar text-nar hover:bg-nar hover:text-white disabled:border-mist disabled:text-ink/50 disabled:hover:bg-transparent"
        >
          {inRoute ? "Rotada" : "Rotaya ekle"}
        </button>
        {!place.analysis && (
          <button
            type="button"
            onClick={() => onAnalyze(place)}
            disabled={analyzing}
            className="px-4 py-1.5 rounded-full text-sm font-medium text-bogaz hover:underline disabled:opacity-60"
          >
            {analyzing ? "Yorumlar okunuyor…" : "Yorumları özetle"}
          </button>
        )}
      </div>

      {place.analysisError && <p className="mt-3 text-sm text-nar">{place.analysisError}</p>}
      {place.analysis && <Analysis analysis={place.analysis} />}
    </li>
  );
}
