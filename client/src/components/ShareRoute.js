import React, { useState } from "react";
import { buildShareUrl, shareSummary } from "../shareRoute";
import { formatTime } from "../evening";

const isLocal = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);

// "Paylaş": telefonda sistemin paylaşım menüsü, bilgisayarda link + WhatsApp
export default function ShareRoute({ route, routeName, start, startTime, timeline }) {
  const [share, setShare] = useState(null); // { url, summary }
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function handleShare() {
    setError("");
    setCopied(false);
    let url;
    try {
      url = await buildShareUrl({ routeName, startTime, start, route });
    } catch (err) {
      console.warn(err);
      setError("Paylaşım linki oluşturulamadı.");
      return;
    }
    const summary = shareSummary({ routeName, route, timeline, formatTime });
    // Dokunmatik cihazlarda sistemin paylaşım menüsü (WhatsApp, Mesajlar…)
    const touch = window.matchMedia?.("(pointer: coarse)").matches;
    if (touch && navigator.share) {
      try {
        await navigator.share({ title: routeName || "Akşamın rotası", text: summary, url });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return; // kullanıcı vazgeçti
      }
    }
    setShare({ url, summary });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
    } catch {
      setError("Kopyalanamadı, linki seçip elle kopyala.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleShare}
        disabled={route.length === 0}
        className="px-5 py-2.5 rounded-full border border-paper/30 text-paper font-medium hover:border-paper disabled:opacity-40"
      >
        Paylaş
      </button>
      {(share || error) && (
        <div className="basis-full mt-2 rounded-lg bg-dusk p-3 text-sm">
          {error && <p className="text-lamp">{error}</p>}
          {share && (
            <>
              <label className="block text-paper/60 text-xs mb-1" htmlFor="paylasim-linki">
                Bu linki açan rotayı aynı saatlerle görür
              </label>
              <input
                id="paylasim-linki"
                readOnly
                value={share.url}
                onFocus={(e) => e.target.select()}
                className="w-full bg-ink/60 text-paper/80 rounded px-2 py-1.5 text-xs focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <button type="button" onClick={copy} className="text-paper underline underline-offset-2 hover:text-lamp">
                  {copied ? "Kopyalandı" : "Linki kopyala"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${share.summary}\n${share.url}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-paper underline underline-offset-2 hover:text-lamp"
                >
                  WhatsApp'ta gönder
                </a>
                <button type="button" onClick={() => setShare(null)} className="text-paper/50 hover:text-paper">
                  Kapat
                </button>
              </div>
              {isLocal() && (
                <p className="mt-2 text-xs text-paper/45">
                  Uygulama şu an sadece bu bilgisayarda çalıştığı için link başka cihazda açılmaz; yayına alınınca açılır.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
