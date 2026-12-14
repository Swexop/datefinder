import React from "react";
import Badge from "./Badge.js";

export default function PlaceCard({ place, isFavorite, onToggleFavorite, onAddToRoute, onAnalyze, analyzing }) {
  const { analysis } = place;

  return (
    <div className="p-3 border rounded flex flex-col gap-1">
      <div className="flex justify-between">
        <h2 className="font-semibold">{place.name}</h2>
        <button onClick={() => onToggleFavorite(place)} className="px-2 py-1 bg-yellow-400 rounded text-xs">
          {isFavorite ? "Favorilerden Çıkar" : "Favorilere Ekle"}
        </button>
      </div>
      <div className="text-sm text-gray-700">{place.address}</div>
      <div className="flex gap-2 mt-1">
        <Badge>⭐ {place.rating || "N/A"}</Badge>
        <Badge>💬 {place.user_ratings_total || 0}</Badge>
        {place.price_level != null && <Badge>💰{"$".repeat(place.price_level)}</Badge>}
      </div>

      <div className="mt-2 flex gap-2">
        <button onClick={() => onAddToRoute(place)} className="px-3 py-1 bg-green-600 text-white rounded">
          Rota +
        </button>
        <button
          onClick={() => onAnalyze(place)}
          disabled={analyzing}
          className="px-3 py-1 bg-purple-600 text-white rounded text-xs"
        >
          {analyzing ? "Yükleniyor..." : "AI Analiz"}
        </button>
      </div>

      {analysis && (
        <div className="mt-2 p-2 border rounded bg-gray-50 text-sm">
          <div>
            <strong>Özet:</strong> {analysis.summary}
          </div>
          {analysis.positives.length > 0 && (
            <div>
              <strong>Olumlu:</strong> {analysis.positives.join(", ")}
            </div>
          )}
          {analysis.negatives.length > 0 && (
            <div>
              <strong>Olumsuz:</strong> {analysis.negatives.join(", ")}
            </div>
          )}
          {analysis.price_assessment && (
            <div>
              <strong>Fiyat Değerlendirmesi:</strong> {analysis.price_assessment}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
