import React, { Suspense, lazy, useMemo } from "react";
import { Reorder } from "framer-motion";
import {
  formatTime,
  formatDuration,
  STAY_STEP,
  STAY_MIN,
  STAY_MAX,
  parseTime,
  planDate,
  pointOf,
  timeWithSuffix,
} from "../evening";
import { checkStay } from "../openingHours";
import useLegs from "../useLegs";
import LegRow from "./LegRow";
import ShareRoute from "./ShareRoute";
import useWeather, { isOutdoor } from "../useWeather";
import { THEMES } from "../themes";
import { CATEGORIES } from "./SearchPanel";

// Durak rozeti, durağın kategorisinin temasındaki vurgu rengini taşır; kategorisi yoksa sayfanınkini
const stopColor = (stop) => THEMES[stop.category]?.colors.nar || null;
const categoryLabel = (stop) => CATEGORIES.find((c) => c.value === stop.category)?.label || "";

// Harita kütüphanesi sadece rotada durak varken yüklenir
const RouteMap = lazy(() => import("./RouteMap"));

// Buluşma saatini 15'er dakika kaydırır, gün içinde kalır.
function shiftTime(text, delta) {
  const t = ((parseTime(text) ?? 19 * 60) + delta + 1440) % 1440;
  return formatTime(t);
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

// Durakta geçirilecek süre boyunca açık mı? Açılış saatleri bilinen (OpenStreetMap ya da Google) mekânlar için.
function HoursNote({ stop, eveningDate, arrive, leave }) {
  const check = stop.opening_hours_text ? checkStay(stop.opening_hours_text, eveningDate, arrive, leave) : null;
  if (!check) return null;
  const title = `${stop.source === "osm" ? "OpenStreetMap'teki" : "Google'daki"} açılış saatleri: ${stop.opening_hours_text}`;
  if (check.status === "open") {
    return (
      <p className="text-xs text-paper/50" title={title}>
        {check.until == null ? "Bütün gece açık" : `${timeWithSuffix(check.until, "dative")} kadar açık`}
      </p>
    );
  }
  const text =
    check.status === "closes"
      ? `${timeWithSuffix(check.until, "locative")} kapanıyor, kalış süresini kısaltmak gerekebilir`
      : check.opensAt != null
        ? `Vardığında kapalı olabilir, ${timeWithSuffix(check.opensAt, "locative")} açılıyor`
        : check.closedAt != null
          ? `Vardığında kapalı olabilir, ${timeWithSuffix(check.closedAt, "locative")} kapanıyor`
          : "O gün kapalı görünüyor";
  return (
    <p className="mt-0.5 text-xs font-medium text-lamp" title={title}>
      <span aria-hidden="true">⚠ </span>
      {text}
    </p>
  );
}

// Varış saatindeki hava; açık havadaki duraklarda yağış uyarısı
function WeatherNote({ stop, weather }) {
  if (!weather) return null;
  const rain = weather.rain != null && weather.rain >= 20 ? `, yağış ihtimali %${weather.rain}` : "";
  return (
    <>
      <p className="text-xs text-paper/50">
        {weather.temp}° {weather.text}
        {rain}
      </p>
      {weather.wet && isOutdoor(stop) && (
        <p className="mt-0.5 text-xs font-medium text-lamp">
          <span aria-hidden="true">☂ </span>
          Açık havada; yağmur bekleniyor, kapalı bir yer düşünebilirsin
        </p>
      )}
    </>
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
  onLegModeChange,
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

  const { timeline, legs, departMinutes } = useLegs(route, start, startTime);

  // Harita noktaları: varsa başlangıç, sonra duraklar; mapLegs[j] = j. noktaya giden yol
  const mapPathsKey = legs.map((l) => (l?.data?.path ? `${l.mode}:${l.data.path.length}` : l?.mode || "")).join("|");
  const { mapPoints, mapLegs } = useMemo(() => {
    const pts = [];
    const lg = [];
    const startPoint = pointOf(start);
    if (startPoint) {
      pts.push({ ...startPoint, label: start.current ? "Konumun" : start.label || "Çıkış noktası", start: true });
      lg.push(null);
    }
    route.forEach((stop, i) => {
      const p = pointOf(stop);
      if (!p) return;
      pts.push({ ...p, label: stop.name, color: stopColor(stop) });
      // İlk durağa giden yol sadece başlangıç varken çizilir
      lg.push(i === 0 && !startPoint ? null : legs[i] ? { mode: legs[i].mode, path: legs[i].data?.path || null } : null);
    });
    return { mapPoints: pts, mapLegs: lg };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, start, mapPathsKey]);
  // Plan bugün için; buluşma saati çoktan geçtiyse yarın. Saatler o günün gece yarısından sayılır.
  const eveningDate = planDate(parseTime(startTime) ?? 19 * 60);
  eveningDate.setHours(0, 0, 0, 0);
  const weatherAt = useWeather(route.length ? pointOf(route[0]) : null, eveningDate);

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

      {route.length > 0 && (
        <div className="mt-5">
          <Suspense fallback={<div className="h-56 sm:h-64 rounded-lg bg-dusk" aria-hidden="true" />}>
            <RouteMap points={mapPoints} legs={mapLegs} />
          </Suspense>
        </div>
      )}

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
              {legs[i] && (i > 0 || start) && (
                <LegRow
                  leg={legs[i]}
                  toName={stop.name}
                  onModeChange={(mode) => onLegModeChange(stop, mode)}
                  departureAt={i === 0 ? departMinutes(0) : null}
                  startLabel={start?.current ? "konumundan" : "çıkış noktasından"}
                />
              )}
              <div className="stop-row flex items-start gap-3">
              <span
                className="stop-badge relative z-10 shrink-0 w-8 h-8 rounded-full bg-nar text-white text-sm font-bold grid place-items-center"
                style={stopColor(stop) ? { background: stopColor(stop) } : undefined}
                title={categoryLabel(stop)}
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold tabular-nums text-lamp">
                  {formatTime(t.arrive)} – {formatTime(t.leave)}
                </p>
                <HoursNote stop={stop} eveningDate={eveningDate} arrive={t.arrive} leave={t.leave} />
                <WeatherNote stop={stop} weather={weatherAt(t.arrive)} />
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
          Akşam <span className="font-semibold text-lamp tabular-nums">{formatTime(timeline.end)}</span> civarı biter.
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
        <ShareRoute route={route} routeName={routeName} start={start} startTime={startTime} timeline={timeline} />
      </div>

      <p aria-live="polite" className={`mt-3 text-sm min-h-[1.25rem] ${message?.type === "error" ? "text-lamp" : "text-paper/80"}`}>
        {message?.text}
      </p>
    </section>
  );
}
