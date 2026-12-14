import React from "react";
import { Reorder } from "framer-motion";
import {
  buildTimeline,
  formatTime,
  formatDuration,
  LONG_WALK_MIN,
  STAY_STEP,
  STAY_MIN,
  STAY_MAX,
  parseTime,
  travelFromStart,
} from "../evening";

// Buluşma saatini 15'er dakika kaydırır, gün içinde kalır.
function shiftTime(text, delta) {
  const t = ((parseTime(text) ?? 19 * 60) + delta + 1440) % 1440;
  return formatTime(t);
}

const kmFormat = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
function formatMeters(m) {
  return m < 1000 ? `${Math.round(m / 50) * 50} m` : `${kmFormat.format(m / 1000)} km`;
}

// İki durak arasındaki yol: fener çizgisinin yanında yürüme süresi
function WalkLeg({ walk }) {
  const long = walk.minutes > LONG_WALK_MIN;
  return (
    <p className="walk-leg pl-11 mb-2 text-xs text-paper/50">
      {long
        ? `${formatMeters(walk.meters)}, yürüyerek ${formatDuration(walk.minutes)}. Taksi ya da vapur daha iyi olabilir.`
        : walk.meters < 50
          ? "Hemen yanında"
          : `${formatDuration(walk.minutes)} yürüyüş, ${formatMeters(walk.meters)}`}
    </p>
  );
}

// Başlangıç noktası: yazılan adres, o anki konum ya da boş (Google Maps konumdan başlatır)
function StartPoint({ start, text, status, onTextChange, onResolve, onUseMyLocation }) {
  return (
    <div className="mt-4">
      <label htmlFor="baslangic" className="block text-sm text-paper/60">
        Nereden çıkıyorsun?
      </label>
      <input
        id="baslangic"
        type="text"
        value={text}
        placeholder={start?.current ? "Konumun kullanılıyor" : "Boş bırakırsan konumundan"}
        onChange={(e) => onTextChange(e.target.value)}
        onBlur={onResolve}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onResolve();
          }
        }}
        maxLength={120}
        className="mt-1 w-full bg-transparent text-paper placeholder:text-paper/35 border-b border-paper/20 pb-1.5 focus:outline-none focus-visible:border-lamp"
      />
      <p aria-live="polite" className="mt-1.5 text-xs min-h-[1rem]">
        {status?.loading && <span className="text-paper/60">Aranıyor…</span>}
        {status?.error && <span className="text-lamp">{status.error}</span>}
        {!status && start && !start.current && <span className="text-paper/60">{start.label}</span>}
        {!status && !text && (
          <button type="button" onClick={onUseMyLocation} className="text-paper/70 underline underline-offset-2 hover:text-paper">
            {start?.current ? "Konumunu yenile" : "Çıkış saati için konumumu kullan"}
          </button>
        )}
      </p>
    </div>
  );
}

// İlk duraktan önce: ne zaman yola çıkmalı
function DepartureLeg({ start, travel, arrive }) {
  const from = start.current ? "Konumundan" : "Çıkış noktasından";
  const how =
    travel.mode === "walk"
      ? `${formatDuration(travel.minutes)} yürüyüş`
      : `araç ya da toplu taşımayla yaklaşık ${formatDuration(travel.minutes)}`;
  return (
    <div className="walk-leg pl-11 mb-2 text-xs text-paper/60">
      <p>
        <span className="font-semibold text-lamp tabular-nums">
          {formatTime(Math.floor((arrive - travel.minutes) / 5) * 5)}
        </span>{" "}
        civarı yola çık
      </p>
      <p>
        {from} {formatMeters(travel.meters)}, {how}
      </p>
    </div>
  );
}

function StayControl({ stop, stay, onChange }) {
  const btn =
    "w-7 h-7 rounded-full text-paper/60 hover:text-paper hover:bg-dusk disabled:opacity-30 disabled:hover:bg-transparent leading-none";
  return (
    <span className="mt-1 -ml-1.5 inline-flex items-center gap-1 text-xs text-paper/60">
      <button
        type="button"
        className={btn}
        onClick={() => onChange(stop, -STAY_STEP)}
        disabled={stay <= STAY_MIN}
        aria-label={`${stop.name} için süreyi ${STAY_STEP} dakika kısalt`}
      >
        −
      </button>
      <span className="min-w-[6rem] text-center">{formatDuration(stay)} kalış</span>
      <button
        type="button"
        className={btn}
        onClick={() => onChange(stop, STAY_STEP)}
        disabled={stay >= STAY_MAX}
        aria-label={`${stop.name} için süreyi ${STAY_STEP} dakika uzat`}
      >
        +
      </button>
    </span>
  );
}

function mapsQuery(place) {
  return encodeURIComponent(place.name + " " + (place.address || ""));
}

export default function RoutePanel({
  route,
  onReorder,
  onRemove,
  onStayChange,
  startTime,
  onStartTimeChange,
  start,
  startText,
  startStatus,
  onStartTextChange,
  onStartResolve,
  onUseMyLocation,
  routeName,
  onRouteNameChange,
  notes,
  onNotesChange,
  onSave,
  saving,
  message,
}) {
  // Adres yazıldıysa tarif oradan başlar. Yazılmadıysa başlangıç verilmez ve Google Maps
  // o anki konumu kullanır (Maps URLs: origin boşsa kullanıcının konumu).
  function openInGoogleMaps() {
    let url;
    if (start && !start.current) {
      url = "https://www.google.com/maps/dir/" + [encodeURIComponent(start.query), ...route.map(mapsQuery)].join("/");
    } else {
      const text = (p) => `${p.name} ${p.address || ""}`.trim();
      const params = new URLSearchParams({ api: "1", destination: text(route[route.length - 1]) });
      if (route.length > 1) params.set("waypoints", route.slice(0, -1).map(text).join("|"));
      url = "https://www.google.com/maps/dir/?" + params.toString();
    }
    window.open(url, "_blank", "noopener");
  }

  const timeline = buildTimeline(route, startTime);
  const departure = route.length > 0 && start ? travelFromStart(start, route[0]) : null;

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

      <div className="mt-4 flex items-center gap-3">
        <span id="bulusma-saati" className="text-sm text-paper/60">
          Buluşma saati
        </span>
        <div role="group" aria-labelledby="bulusma-saati" className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onStartTimeChange((t) => shiftTime(t, -STAY_STEP))}
            aria-label="Buluşmayı 15 dakika öne al"
            className="w-8 h-8 rounded-full text-paper/60 hover:text-paper hover:bg-dusk text-lg leading-none"
          >
            −
          </button>
          <output aria-live="polite" className="font-display text-3xl text-lamp tabular-nums min-w-[5.5rem] text-center">
            {startTime}
          </output>
          <button
            type="button"
            onClick={() => onStartTimeChange((t) => shiftTime(t, STAY_STEP))}
            aria-label="Buluşmayı 15 dakika ileri al"
            className="w-8 h-8 rounded-full text-paper/60 hover:text-paper hover:bg-dusk text-lg leading-none"
          >
            +
          </button>
        </div>
      </div>

      <StartPoint
        start={start}
        text={startText}
        status={startStatus}
        onTextChange={onStartTextChange}
        onResolve={onStartResolve}
        onUseMyLocation={onUseMyLocation}
      />

      {route.length === 0 ? (
        <p className="mt-6 text-paper/70 leading-relaxed">
          Soldaki listeden <strong className="text-paper">Rotaya ekle</strong> ile durak ekle. Durakları sürükleyerek
          sıralayabilirsin.
        </p>
      ) : (
        <Reorder.Group as="ol" axis="y" values={route} onReorder={onReorder} className="route-thread mt-6 space-y-2">
          {route.map((stop, i) => {
            const t = timeline.stops[i];
            return (
            <Reorder.Item
              key={stop.place_id}
              value={stop}
              className="relative cursor-grab active:cursor-grabbing"
            >
              {i === 0 && departure && <DepartureLeg start={start} travel={departure} arrive={t.arrive} />}
              {t.walk && <WalkLeg walk={t.walk} />}
              <div className="stop-row flex items-start gap-3">
              <span
                className="relative z-10 shrink-0 w-8 h-8 rounded-full bg-nar text-white text-sm font-bold grid place-items-center"
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold tabular-nums text-lamp">
                  {formatTime(t.arrive)} – {formatTime(t.leave)}
                </p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery(stop)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-paper hover:underline decoration-lamp underline-offset-4"
                >
                  {stop.name}
                </a>
                {stop.address && <p className="text-sm text-paper/55 truncate">{stop.address}</p>}
                <StayControl stop={stop} stay={t.stay} onChange={onStayChange} />
              </div>
              <button
                type="button"
                onClick={() => onRemove(stop)}
                aria-label={`${stop.name} rotadan çıkar`}
                className="shrink-0 w-8 h-8 rounded-full text-paper/50 hover:text-paper hover:bg-dusk text-xl leading-none"
              >
                ×
              </button>
              </div>
            </Reorder.Item>
            );
          })}
        </Reorder.Group>
      )}

      {route.length > 0 && (
        <p className="mt-5 text-paper/80">
          Akşam <span className="font-semibold text-lamp tabular-nums">{formatTime(timeline.end)}</span> civarı biter
          {timeline.walkedMeters >= 50 && `, toplam ${formatMeters(timeline.walkedMeters)} yürürsünüz`}.
        </p>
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
