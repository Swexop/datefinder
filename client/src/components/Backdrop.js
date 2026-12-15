import React from "react";

// Arka plan: şehir üstünde yavaşça akan kesikli rota çizgileri ve üzerlerinde yanıp sönen sokak lambaları.
// Metnin olduğu sol tarafta görünmez, sağa doğru belirginleşir; okumayı bölmesin diye çok soluk.
// Sistemde "hareketi azalt" açıksa index.html'deki kural animasyonları durdurur, çizim sabit kalır.

const ROUTES = [
  "M -40 560 C 180 520, 260 380, 470 400 S 760 520, 1040 300",
  "M -40 220 C 140 260, 320 120, 520 170 S 820 330, 1040 210",
  "M 120 760 C 260 620, 520 660, 640 520 S 860 260, 1040 120",
];

// Lambalar: rotaların üzerindeki noktalar, her biri farklı gecikmeyle
const LAMPS = [
  { x: 470, y: 400, delay: 0 },
  { x: 760, y: 470, delay: 2.4 },
  { x: 520, y: 170, delay: 4.1 },
  { x: 860, y: 290, delay: 1.2 },
  { x: 640, y: 520, delay: 3.3 },
  { x: 930, y: 170, delay: 5.2 },
];

export default function Backdrop() {
  return (
    <div aria-hidden="true" className="backdrop pointer-events-none fixed inset-0 lg:right-[26rem] z-0 overflow-hidden">
      <svg viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
        <g fill="none" style={{ stroke: "rgb(var(--c-nar))" }} strokeWidth="1.6" strokeLinecap="round" className="backdrop-routes">
          {ROUTES.map((d, i) => (
            <path key={i} d={d} strokeDasharray="2 12" className="backdrop-route" style={{ animationDelay: `${-i * 17}s` }} />
          ))}
        </g>
        {LAMPS.map((l, i) => (
          <g key={i} className="backdrop-lamp" style={{ animationDelay: `${l.delay}s` }}>
            <circle cx={l.x} cy={l.y} r="16" style={{ fill: "rgb(var(--c-lamp))" }} opacity="0.35" />
            <circle cx={l.x} cy={l.y} r="3.5" style={{ fill: "rgb(var(--c-lamp))" }} />
          </g>
        ))}
      </svg>
    </div>
  );
}
