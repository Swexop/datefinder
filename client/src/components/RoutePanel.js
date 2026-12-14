import React from "react";
import { Reorder } from "framer-motion";

function mapsQuery(place) {
  return encodeURIComponent(place.name + " " + (place.address || ""));
}

export default function RoutePanel({ route, onReorder, routeName, onRouteNameChange, notes, onNotesChange, onSave }) {
  function openInGoogleMaps() {
    if (route.length === 0) return alert("Rota boş");
    window.open("https://www.google.com/maps/dir/" + route.map(mapsQuery).join("/"), "_blank", "noopener");
  }

  return (
    <>
      <h2 className="text-xl font-semibold">Rota Oluştur</h2>
      <input
        type="text"
        placeholder="Rota ismi girin"
        value={routeName}
        onChange={(e) => onRouteNameChange(e.target.value)}
        className="w-full mb-2 p-2 border rounded"
      />

      <Reorder.Group axis="y" values={route} onReorder={onReorder} className="mb-2">
        {route.map((item) => (
          <Reorder.Item
            key={item.place_id}
            value={item}
            className="p-2 border rounded mb-1 flex justify-between items-center"
          >
            <span>{item.name}</span>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery(item)}`}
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
        onChange={(e) => onNotesChange(e.target.value)}
      />

      <div className="flex gap-2 mb-4">
        <button onClick={onSave} className="px-4 py-2 bg-green-600 text-white rounded">
          Kaydet
        </button>
        <button onClick={openInGoogleMaps} className="px-4 py-2 bg-purple-600 text-white rounded">
          Rota Google Maps’te Aç
        </button>
      </div>
    </>
  );
}
