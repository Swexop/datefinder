import React from "react";

const numberFormat = new Intl.NumberFormat("tr-TR");
const kmFormat = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

// OSM açılış saatlerindeki gün kısaltmalarını Türkçeye çevirir: "Mo-Su 08:00-23:00" -> "Pzt-Paz 08:00-23:00"
const OSM_DAYS = { Mo: "Pzt", Tu: "Sal", We: "Çar", Th: "Per", Fr: "Cum", Sa: "Cmt", Su: "Paz", PH: "Resmî tatil", off: "kapalı" };
function formatOsmHours(text) {
  if (text.trim() === "24/7") return "7/24 açık";
  return text.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, (d) => OSM_DAYS[d]).replace(/;\s*/g, "; ");
}

function formatDistance(m) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${kmFormat.format(m / 1000)} km`;
}

// OSM reservation etiketi ya da Google reservable (true/false)
const RESERVATION_TEXT = {
  yes: "Rezervasyon alıyor",
  true: "Rezervasyon alıyor",
  required: "Rezervasyon şart",
  recommended: "Rezervasyon önerilir",
  no: "Rezervasyon almıyor",
  false: "Rezervasyon almıyor",
};

const SERVES_TEXT = {
  breakfast: "Kahvaltı",
  brunch: "Brunch",
  lunch: "Öğle yemeği",
  dinner: "Akşam yemeği",
  beer: "Bira",
  wine: "Şarap",
  vegetarian_food: "Vejetaryen seçenek",
};

// OSM mutfak etiketleri; bilinmeyenler gösterilmez
const CUISINE_TEXT = {
  turkish: "Türk mutfağı", regional: "Yöresel", local: "Yöresel", fish: "Balık", seafood: "Deniz ürünleri",
  meyhane: "Meyhane", kebab: "Kebap", steak_house: "Et", italian: "İtalyan", pizza: "Pizza", burger: "Burger",
  mediterranean: "Akdeniz", greek: "Yunan", french: "Fransız", japanese: "Japon", sushi: "Suşi", asian: "Asya",
  chinese: "Çin", mexican: "Meksika", international: "Dünya mutfağı", vegan: "Vegan", vegetarian: "Vejetaryen",
  breakfast: "Kahvaltı", coffee_shop: "Kahve", coffee: "Kahve", tea: "Çay", cake: "Pasta", dessert: "Tatlı",
  ice_cream: "Dondurma", baklava: "Baklava", wine: "Şarap", cocktail: "Kokteyl",
};

const chipBase = "inline-block rounded-full px-2.5 py-0.5 text-xs";
const chip = `${chipBase} bg-mist/60 text-ink/80`;
const link = "text-bogaz hover:underline";

// Rezervasyon, ne servis ettiği, menü ve iletişim. Google'da yorum özetiyle gelir.
function PlaceInfo({ place, isGoogle }) {
  const d = place.details;
  const reservation = isGoogle ? d?.reservable : place.reservation;
  const reservationText = reservation == null ? null : RESERVATION_TEXT[String(reservation)];
  const tags = isGoogle
    ? [
        ...(d?.serves || []).map((k) => SERVES_TEXT[k]).filter(Boolean),
        d?.takeout === true && "Paket servis",
        d?.delivery === true && "Eve teslimat",
      ].filter(Boolean)
    : [...new Set((place.cuisine || []).map((c) => CUISINE_TEXT[c]).filter(Boolean))];
  const phoneHref = place.phone ? `tel:${place.phone.replace(/[^\d+]/g, "")}` : null;

  // Eski kayıtlarda adres şemasız olabilir ("www.ornek.com"); sadece http(s) açılır.
  const href = (u) => (/^https?:\/\//i.test(u) ? u : /^[\w.-]+\.[a-z]{2,}/i.test(u) ? `https://${u}` : null);
  const links = [];
  if (place.menu_url && href(place.menu_url)) links.push({ href: href(place.menu_url), text: "Menü" });
  if (place.website && href(place.website)) links.push({ href: href(place.website), text: "Web sitesi" });
  if (isGoogle && d?.maps_url) links.push({ href: d.maps_url, text: "Menü, telefon ve web sitesi Google Maps'te" });

  if (!reservationText && tags.length === 0 && links.length === 0 && !phoneHref && !d?.editorial_summary) return null;

  return (
    <div className="mt-2 space-y-1.5 text-sm">
      {d?.editorial_summary && <p className="text-ink/75 italic max-w-2xl">{d.editorial_summary}</p>}
      {(reservationText || tags.length > 0) && (
        <p className="flex flex-wrap gap-1.5">
          {reservationText && (
            <span
              className={`${chipBase} font-medium ${
                reservation === "required"
                  ? "bg-nar/15 text-nar-dark"
                  : reservation === false || reservation === "no"
                    ? "bg-mist/60 text-ink/80"
                    : "bg-bogaz/15 text-bogaz"
              }`}
            >
              {reservationText}
            </span>
          )}
          {tags.map((t) => (
            <span key={t} className={chip}>
              {t}
            </span>
          ))}
        </p>
      )}
      {(links.length > 0 || phoneHref) && (
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          {links.map((l) => (
            <a key={l.text} href={l.href} target="_blank" rel="noopener noreferrer" className={link}>
              {l.text}
            </a>
          ))}
          {phoneHref && (
            <a href={phoneHref} className={link}>
              {place.phone}
            </a>
          )}
        </p>
      )}
    </div>
  );
}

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
  // Eski kayıtlarda source alanı yok; onlar Google'dan geliyordu.
  const isGoogle = (place.source || "google") === "google";

  return (
    <li className="py-5">
      <div className="flex gap-4 items-start">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold leading-snug">{place.name}</h3>
          <p className="text-sm text-ink/60">{place.address}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            {isGoogle && (
              <>
                <span>
                  <span className="text-lamp" aria-hidden="true">★ </span>
                  <span className="font-semibold">{place.rating ? place.rating.toLocaleString("tr-TR") : "Puan yok"}</span>
                </span>
                <span className="text-ink/70">{numberFormat.format(place.user_ratings_total || 0)} yorum</span>
              </>
            )}
            {place.distance_m != null && <span className="text-ink/70">{formatDistance(place.distance_m)}</span>}
            {place.opening_hours_text && place.source === "osm" && (
              <span className="text-ink/70" title="OpenStreetMap'teki açılış saatleri">
                {formatOsmHours(place.opening_hours_text)}
              </span>
            )}
            {place.price_level > 0 && (
              <span className="text-ink/70" aria-label={`Fiyat seviyesi ${place.price_level}/4`}>
                {"₺".repeat(place.price_level)}
              </span>
            )}
            {openNow === true && <span className="text-bogaz font-medium">Şu an açık</span>}
            {openNow === false && <span className="text-ink/50">Şu an kapalı</span>}
          </p>
          <PlaceInfo place={place} isGoogle={isGoogle} />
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
        {isGoogle && !place.analysis && (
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
