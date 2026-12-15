import React from "react";
import { formatDuration, formatTime } from "../evening";

const kmFormat = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
export function formatMeters(m) {
  if (m < 50) return "birkaç adım";
  return m < 1000 ? `${Math.round(m / 50) * 50} m` : `${kmFormat.format(m / 1000)} km`;
}

const MODES = [
  { value: "walk", label: "Yürü" },
  { value: "transit", label: "Toplu taşıma" },
  { value: "drive", label: "Araba" },
];

function ModeSwitch({ mode, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border border-paper/20 p-0.5">
      {MODES.map((m) => (
        <button
          key={m.value}
          type="button"
          aria-pressed={mode === m.value}
          onClick={() => onChange(m.value)}
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
            mode === m.value ? "bg-paper text-ink" : "text-paper/65 hover:text-paper"
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

// Toplu taşıma adımları: "3 dk yürü", [T1] Kabataş yönü, Karaköy 19:42, 4 durak
function TransitSteps({ steps }) {
  return (
    <ol className="mt-1.5 space-y-1">
      {steps.map((s, i) =>
        s.type === "walk" ? (
          <li key={i} className="text-paper/55">
            {formatDuration(s.minutes)} yürü
          </li>
        ) : (
          <li key={i} className="flex flex-wrap items-baseline gap-x-1.5 text-paper/80">
            <span
              className="inline-block rounded px-1.5 py-px text-[11px] font-bold leading-tight"
              style={{ background: s.color || "#F5F1F3", color: s.textColor || "#2B1630" }}
            >
              {s.line || s.vehicle}
            </span>
            <span>
              {s.vehicle && s.line ? `${s.vehicle}, ` : ""}
              {s.headsign ? `${s.headsign} yönü` : ""}
            </span>
            <span className="text-paper/55">
              {s.from}
              {s.departs ? ` ${s.departs}` : ""}, {s.stopCount} durak sonra {s.to}
            </span>
          </li>
        )
      )}
    </ol>
  );
}

function Parking({ list }) {
  if (!list?.length) return <p className="mt-1 text-paper/45">Yakında kayıtlı otopark bulunamadı.</p>;
  return (
    <p className="mt-1 text-paper/70">
      Yakın otopark:{" "}
      {list.map((p, i) => (
        <React.Fragment key={i}>
          {i > 0 && ", "}
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-paper"
          >
            {p.name}
          </a>{" "}
          {formatMeters(p.distance_m)}
        </React.Fragment>
      ))}
    </p>
  );
}

function Summary({ leg }) {
  if (leg.status === "error") return <p className="mt-1 text-lamp">{leg.error}</p>;
  const d = leg.data;
  if (!d) return <p className="mt-1 text-paper/45">Hesaplanıyor…</p>;
  if (d.meters != null && d.meters < 50 && leg.mode === "walk") return <p className="mt-1 text-paper/60">Hemen yanında</p>;
  return (
    <>
      <p className="mt-1 text-paper/75">
        <span className="font-semibold text-paper">{formatDuration(d.minutes)}</span>
        {d.meters != null && `, ${formatMeters(d.meters)}`}
        {d.trafficFreeMinutes != null && d.trafficFreeMinutes !== d.minutes && (
          <span className="text-paper/55"> (trafik olmasa {formatDuration(d.trafficFreeMinutes)})</span>
        )}
        {leg.status === "loading" && <span className="text-paper/40"> güncelleniyor…</span>}
      </p>
      {leg.mode === "transit" && d.steps?.length > 0 && <TransitSteps steps={d.steps} />}
      {leg.mode === "drive" && <Parking list={d.parking} />}
      {d.note && <p className="mt-1 text-paper/45">{d.note}</p>}
    </>
  );
}

// Bir durağa giden yol: ulaşım seçimi, süre ve ayrıntılar. Başlangıç yolu için yola çıkış saati de.
export default function LegRow({ leg, onModeChange, departureAt, startLabel, toName }) {
  return (
    <div className="walk-leg pl-11 mb-2 text-xs">
      {departureAt != null && (
        <p className="mb-1 text-paper/70">
          <span className="font-semibold text-lamp tabular-nums">{formatTime(Math.floor(departureAt / 5) * 5)}</span> civarı{" "}
          {startLabel} yola çık
        </p>
      )}
      <ModeSwitch mode={leg.mode} onChange={onModeChange} label={`${toName} durağına ulaşım`} />
      <Summary leg={leg} />
    </div>
  );
}
