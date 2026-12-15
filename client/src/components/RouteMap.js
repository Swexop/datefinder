import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Harita altlığı: OpenStreetMap'in kendi karoları (anahtarsız, atıf zorunlu, yoğun kullanım için
// uygun değil: https://operations.osmfoundation.org/policies/tiles/). Koyu görünüm CSS filtresiyle.
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları';

// Yol çizgileri: yürüyüş temanın vurgu renginde kesikli (rengi index.html'deki .route-line-walk verir),
// toplu taşıma boğaz mavisi, araba nar kırmızısı
const LINE_STYLE = {
  walk: { color: "#F0B04A", weight: 3, dashArray: "2 7", lineCap: "round", className: "route-line-walk" },
  transit: { color: "#5FB3C2", weight: 4 },
  drive: { color: "#E0566E", weight: 4 },
};

const HEX = /^#[0-9A-Fa-f]{6}$/;

function numberIcon(n, color) {
  const style = HEX.test(color || "") ? ` style="background:${color}"` : "";
  return L.divIcon({
    className: "",
    html: `<span class="route-map-stop"${style}>${n}</span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

const START_ICON = L.divIcon({
  className: "",
  html: '<span class="route-map-start" aria-hidden="true"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// points: [{ lat, lng, label, start? }], legs: i. noktaya giden yol { mode, path } ya da null
export default function RouteMap({ points, legs }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const lastBoundsKey = useRef("");

  useEffect(() => {
    map.current = L.map(box.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || points.length === 0) return;
    layer.current.clearLayers();

    points.forEach((p, i) => {
      if (i === 0) return;
      const leg = legs[i];
      const from = points[i - 1];
      const path = leg?.path?.length > 1 ? leg.path : [[from.lat, from.lng], [p.lat, p.lng]];
      const style = LINE_STYLE[leg?.mode] || LINE_STYLE.walk;
      // Gerçek yol gelmediyse düz ve soluk çizgi
      L.polyline(path, leg?.path ? style : { ...style, opacity: 0.5, dashArray: "4 8" }).addTo(layer.current);
    });

    let n = 0;
    points.forEach((p) => {
      const marker = L.marker([p.lat, p.lng], {
        icon: p.start ? START_ICON : numberIcon(++n, p.color),
        title: p.label,
        keyboard: false,
      });
      marker.bindTooltip(escapeHtml(p.label), { direction: "top", offset: [0, -12] });
      marker.addTo(layer.current);
    });

    // Duraklar değişince haritayı onlara sığdır; sadece yol çizgisi geldiğinde kaydırma.
    const key = points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join("|");
    if (key !== lastBoundsKey.current) {
      lastBoundsKey.current = key;
      if (points.length === 1) m.setView([points[0].lat, points[0].lng], 15);
      else m.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [28, 28], maxZoom: 16 });
    }
  }, [points, legs]);

  return <div ref={box} className="route-map h-56 sm:h-64 w-full rounded-lg overflow-hidden" role="region" aria-label="Rota haritası" />;
}
