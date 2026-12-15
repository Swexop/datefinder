import React from "react";

// Arka plan: her kategorinin kendi sahnesi. Metnin olduğu sol tarafta görünmez, sağa doğru belirginleşir;
// okumayı bölmesin diye çok soluk. Renkler temadan (CSS değişkenleri), hareketler index.html'deki
// bd-* animasyonlarından gelir. Sistemde "hareketi azalt" açıksa sahne sabit bir resim olarak kalır.

const c = (name, alpha = 1) => `rgb(var(--c-${name}) / ${alpha})`;
const anim = (name, duration, delay = 0, easing = "linear") => `${name} ${duration}s ${easing} ${delay}s infinite`;

// Kafe: fincanlardan yükselen buhar ve dağınık kahve çekirdekleri
function CafeScene() {
  const wisps = [
    [540, 640, 9, 0], [610, 560, 11, -3], [690, 660, 8, -6], [770, 590, 10, -2],
    [850, 650, 12, -7], [920, 570, 9, -4], [975, 640, 10, -1],
  ];
  const beans = [[600, 190, 20], [720, 110, -30], [880, 230, 60], [960, 120, 10], [820, 380, -50], [660, 330, 35]];
  return (
    <>
      {wisps.map(([x, y, d, delay], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path
            d="M0 0 c -14 -22, 14 -44, 0 -66 s 14 -44, 0 -66"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            style={{ stroke: c("nar", 0.55), animation: anim("bd-rise", d, delay, "ease-out") }}
          />
        </g>
      ))}
      {beans.map(([x, y, r], i) => (
        <g key={`b${i}`} transform={`translate(${x} ${y}) rotate(${r})`}>
          <g style={{ animation: anim("bd-turn", 40 + i * 6, -i * 5) }}>
            <ellipse rx="10" ry="15" style={{ fill: c("nar", 0.4) }} />
            <path d="M0 -12 C -5 -4, 5 4, 0 12" fill="none" strokeWidth="2" style={{ stroke: c("paper", 0.8) }} />
          </g>
        </g>
      ))}
    </>
  );
}

// Restoran: nefes alan tabaklar, çevresinde dolaşan zeytinler, kayan çizgili masa örtüsü
function RestaurantScene() {
  const plates = [[640, 230, 72], [870, 460, 96], [560, 560, 52]];
  return (
    <>
      <g style={{ animation: anim("bd-slide", 9) }}>
        {Array.from({ length: 22 }, (_, i) => (
          <line key={i} x1={420 + i * 40} y1="760" x2={620 + i * 40} y2="560" strokeWidth="6" style={{ stroke: c("bogaz", 0.12) }} />
        ))}
      </g>
      {plates.map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <g style={{ animation: anim("bd-pulse", 7, -i * 2, "ease-in-out") }}>
            <circle r={r} fill="none" strokeWidth="2" style={{ stroke: c("nar", 0.5) }} />
            <circle r={r * 0.72} fill="none" strokeWidth="1.5" style={{ stroke: c("nar", 0.35) }} />
          </g>
          <g style={{ animation: anim("bd-turn", 30 + i * 8, -i * 4) }}>
            <circle cx={r + 18} cy="0" r="6" style={{ fill: c("bogaz", 0.55) }} />
          </g>
        </g>
      ))}
    </>
  );
}

// Bar: yükselen kabarcıklar ve yanıp sönen parıltılar
function BarScene() {
  const bubbles = Array.from({ length: 16 }, (_, i) => ({
    x: 470 + ((i * 137) % 520),
    r: 4 + ((i * 7) % 10),
    d: 10 + ((i * 3) % 8),
    delay: -((i * 2.3) % 14),
    y0: 90 + ((i * 211) % 560), // hareket kapalıyken durduğu yer
  }));
  const glints = [[620, 140], [800, 90], [930, 260], [700, 380], [880, 520]];
  return (
    <>
      {bubbles.map((b, i) => (
        <circle
          key={i}
          cx={b.x}
          cy={b.y0}
          r={b.r}
          fill="none"
          strokeWidth="1.8"
          style={{ stroke: c("lamp", 0.7), "--y0": `${b.y0}px`, animation: anim("bd-bubble", b.d, b.delay, "ease-in") }}
        />
      ))}
      {glints.map(([x, y], i) => (
        <g key={`g${i}`} transform={`translate(${x} ${y})`}>
          <path
            d="M0 -12 L2.5 -2.5 L12 0 L2.5 2.5 L0 12 L-2.5 2.5 L-12 0 L-2.5 -2.5Z"
            style={{ fill: c("nar", 0.7), animation: anim("bd-twinkle", 4, -i * 0.9, "ease-in-out") }}
          />
        </g>
      ))}
    </>
  );
}

// Pastane: dönerek düşen şeker serpintisi ve krema kıvrımları
function PatisserieScene() {
  const colors = ["nar", "bogaz", "lamp"];
  const sprinkles = Array.from({ length: 22 }, (_, i) => ({
    x: 460 + ((i * 113) % 540),
    angle: (i * 47) % 180,
    color: colors[i % 3],
    d: 12 + ((i * 5) % 9),
    delay: -((i * 1.7) % 18),
    y0: 40 + ((i * 173) % 620),
  }));
  return (
    <>
      {sprinkles.map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y0})`}>
          {/* Düşüş açısız grupta: serpinti kendi açısıyla dönük ama yere dik düşer */}
          <g style={{ "--y0": `${s.y0}px`, animation: anim("bd-fall", s.d, s.delay) }}>
            <rect x="-8" y="-3" width="16" height="6" rx="3" transform={`rotate(${s.angle})`} style={{ fill: c(s.color, 0.6) }} />
          </g>
        </g>
      ))}
      {[[700, 560], [900, 300]].map(([x, y], i) => (
        <path
          key={`k${i}`}
          transform={`translate(${x} ${y})`}
          d="M0 0 C 30 -30, 60 0, 30 24 C 0 48, -40 20, -20 -16 C 0 -52, 70 -48, 80 0"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          style={{ stroke: c("nar", 0.3) }}
        />
      ))}
    </>
  );
}

// Müze: kendini çizip silinen kemerler ve bir tablo çerçevesi
function MuseumScene() {
  const arches = [[480, 1], [620, 1.25], [790, 1.5]];
  const draw = (delay) => ({ strokeDasharray: 1, animation: anim("bd-draw", 14, delay, "ease-in-out") });
  return (
    <>
      <line x1="430" y1="620" x2="1000" y2="620" strokeWidth="1.5" style={{ stroke: c("nar", 0.4) }} />
      {arches.map(([x, s], i) => (
        <path
          key={i}
          transform={`translate(${x} 620) scale(${s})`}
          d="M0 0 V-130 A55 55 0 0 1 110 -130 V0"
          pathLength="1"
          fill="none"
          strokeWidth={1.8 / s}
          style={{ stroke: c("nar", 0.6), ...draw(i * 1.6) }}
        />
      ))}
      <g transform="translate(700 120)">
        <rect width="190" height="130" pathLength="1" fill="none" strokeWidth="2" style={{ stroke: c("bogaz", 0.55), ...draw(4.5) }} />
        <rect x="14" y="14" width="162" height="102" pathLength="1" fill="none" strokeWidth="1" style={{ stroke: c("bogaz", 0.45), ...draw(5.2) }} />
      </g>
    </>
  );
}

// Sinema: kayan film şeridi ve sırayla yanan salon ampulleri
function CinemaScene() {
  const bulbs = Array.from({ length: 18 }, (_, i) => 480 + i * 30);
  return (
    <>
      <g transform="translate(380 330) rotate(-9)">
        <g style={{ animation: anim("bd-film", 5) }}>
          <rect x="0" y="0" width="1400" height="110" style={{ fill: c("ink", 0.14) }} />
          {Array.from({ length: 35 }, (_, i) => (
            <g key={i}>
              <rect x={i * 40 + 12} y="8" width="16" height="11" rx="2" style={{ fill: c("paper", 0.9) }} />
              <rect x={i * 40 + 12} y="91" width="16" height="11" rx="2" style={{ fill: c("paper", 0.9) }} />
            </g>
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={`f${i}`} x={i * 160 + 10} y="28" width="140" height="54" fill="none" strokeWidth="2" style={{ stroke: c("nar", 0.5) }} />
          ))}
        </g>
      </g>
      {bulbs.map((x, i) => (
        <circle key={`l${i}`} cx={x} cy="110" r="6" style={{ fill: c("lamp", 0.85), animation: anim("bd-chase", 2.7, i * 0.15, "ease-in-out") }} />
      ))}
      {bulbs.map((x, i) => (
        <circle key={`m${i}`} cx={x} cy="620" r="6" style={{ fill: c("lamp", 0.85), animation: anim("bd-chase", 2.7, (17 - i) * 0.15, "ease-in-out") }} />
      ))}
    </>
  );
}

// Tiyatro: sallanan perde kıvrımları, üstte saçak, sahnede gezinen spot ışığı
function TheaterScene() {
  return (
    <>
      <defs>
        <radialGradient id="bd-spot-glow">
          <stop offset="0%" style={{ stopColor: c("lamp", 0.5) }} />
          <stop offset="100%" style={{ stopColor: c("lamp", 0) }} />
        </radialGradient>
      </defs>
      <g style={{ animation: anim("bd-spot", 16, 0, "ease-in-out") }}>
        <polygon points="720,-20 600,600 840,600" style={{ fill: c("lamp", 0.1) }} />
        <ellipse cx="720" cy="600" rx="170" ry="44" fill="url(#bd-spot-glow)" />
      </g>
      {Array.from({ length: 7 }, (_, i) => (
        <path
          key={i}
          d={`M${880 + i * 22} -10 C ${870 + i * 22} 200, ${894 + i * 22} 420, ${880 + i * 22} 720`}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          style={{
            stroke: c("nar", 0.22 + (i % 2) * 0.12),
            transformBox: "fill-box",
            transformOrigin: "50% 0",
            animation: anim("bd-sway", 6 + (i % 3), -i * 0.8, "ease-in-out"),
          }}
        />
      ))}
      <path d="M420 0 Q 485 70 550 0 Q 615 70 680 0 Q 745 70 810 0 Q 875 70 940 0 Q 1005 70 1070 0 Z" style={{ fill: c("nar", 0.3) }} />
    </>
  );
}

// Manzara: Boğaz dalgaları, batan güneş ve süzülen martılar
function ScenicScene() {
  const waves = [[520, 12], [565, 16], [615, 10], [665, 20]];
  const gulls = [[150, 36, 0], [230, 48, -18], [110, 42, -30]];
  return (
    <>
      <circle cx="800" cy="520" r="78" style={{ fill: c("lamp", 0.22), animation: anim("bd-sink", 24, 0, "ease-in-out") }} />
      {waves.map(([y, d], i) => (
        <path
          key={i}
          d={`M200 ${y} ${"q 50 -16 100 0 t 100 0 ".repeat(5)}`}
          fill="none"
          strokeWidth="2.2"
          strokeLinecap="round"
          style={{ stroke: c("bogaz", 0.55 - i * 0.08), animation: anim("bd-wave", d) }}
        />
      ))}
      {gulls.map(([y, d, delay], i) => (
        <g key={`m${i}`} style={{ animation: anim("bd-glide", d, delay) }}>
          <g transform={`translate(0 ${y})`}>
            <path
              d="M-14 0 Q -7 -9 0 0 Q 7 -9 14 0"
              fill="none"
              strokeWidth="2.2"
              strokeLinecap="round"
              style={{ stroke: c("ink", 0.55), animation: anim("bd-flap", 1.6, -i * 0.5, "ease-in-out") }}
            />
          </g>
        </g>
      ))}
    </>
  );
}

// Romantik: şehir üstünde yavaşça akan kesikli rota çizgileri ve yanıp sönen sokak lambaları
const ROUTES = [
  "M -40 560 C 180 520, 260 380, 470 400 S 760 520, 1040 300",
  "M -40 220 C 140 260, 320 120, 520 170 S 820 330, 1040 210",
  "M 120 760 C 260 620, 520 660, 640 520 S 860 260, 1040 120",
];
const LAMPS = [
  { x: 470, y: 400, delay: 0 },
  { x: 760, y: 470, delay: 2.4 },
  { x: 520, y: 170, delay: 4.1 },
  { x: 860, y: 290, delay: 1.2 },
  { x: 640, y: 520, delay: 3.3 },
  { x: 930, y: 170, delay: 5.2 },
];

function RomanticScene() {
  return (
    <>
      <g fill="none" style={{ stroke: c("nar") }} strokeWidth="1.6" strokeLinecap="round" className="backdrop-routes">
        {ROUTES.map((d, i) => (
          <path key={i} d={d} strokeDasharray="2 12" className="backdrop-route" style={{ animationDelay: `${-i * 17}s` }} />
        ))}
      </g>
      {LAMPS.map((l, i) => (
        <g key={i} className="backdrop-lamp" style={{ animationDelay: `${l.delay}s` }}>
          <circle cx={l.x} cy={l.y} r="16" style={{ fill: c("lamp") }} opacity="0.35" />
          <circle cx={l.x} cy={l.y} r="3.5" style={{ fill: c("lamp") }} />
        </g>
      ))}
    </>
  );
}

// opacity: sahnenin genel soluklığı; okunabilirlik için yoğun sahneler daha soluk
const SCENES = {
  cafe: { Scene: CafeScene, opacity: 0.6 },
  restaurant: { Scene: RestaurantScene, opacity: 0.75 },
  bar: { Scene: BarScene, opacity: 0.75 },
  patisserie: { Scene: PatisserieScene, opacity: 0.6 },
  museum: { Scene: MuseumScene, opacity: 0.85 },
  cinema: { Scene: CinemaScene, opacity: 0.38 },
  theater: { Scene: TheaterScene, opacity: 0.6 },
  scenic: { Scene: ScenicScene, opacity: 0.7 },
  romantic: { Scene: RomanticScene, opacity: 1 },
};

export default function Backdrop({ theme }) {
  const key = SCENES[theme] ? theme : "romantic";
  const { Scene, opacity } = SCENES[key];
  return (
    <div aria-hidden="true" className="backdrop pointer-events-none fixed inset-0 lg:right-[26rem] z-0 overflow-hidden">
      <svg viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
        {/* Kategori değişince yeni sahne yumuşakça belirir */}
        <g key={key} className="bd-scene" style={{ opacity }}>
          <Scene />
        </g>
      </svg>
    </div>
  );
}
