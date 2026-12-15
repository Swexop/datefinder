// Her kategorinin kendi teması: renkler ve başlık yazı tipi. Sayfa, seçili kategoriye göre giyinir.
// Renkler index.html'deki Tailwind ayarında CSS değişkenlerine bağlı (paper, ink, nar…), bu yüzden
// bileşenler aynı sınıfları kullanmaya devam eder; tema sadece değişkenleri değiştirir.
//
// paper: sayfa zemini · ink: rota paneli ve koyu yazı · dusk: panelde ikincil yüzey
// nar: ana düğme ve vurgu · narDark: üzerine gelince · bogaz: ikincil bilgi rengi
// lamp: koyu zeminde vurgu · mist: açık zeminde çizgiler
// shape.full: düğme, çip ve rozetlerin köşesi (9999px = hap) · shape.lg: kart ve harita köşesi
// Arka plan sahnesi Backdrop.js'te, durak rozetinin özel şekli (elmas, altıgen…) index.html'de.

export const THEMES = {
  cafe: {
    name: "Türk kahvesi",
    font: "Fraunces",
    shape: { full: "9999px", lg: "18px" },
    colors: { paper: "#F4EEE6", ink: "#2E1E16", dusk: "#46322A", nar: "#A4532B", narDark: "#84401F", bogaz: "#3F6B5E", lamp: "#E8B86B", mist: "#E0D4C6" },
  },
  restaurant: {
    name: "Meyhane sofrası",
    font: "DM Serif Display",
    shape: { full: "8px", lg: "6px" },
    colors: { paper: "#F3F1EA", ink: "#1E2A24", dusk: "#2E3D35", nar: "#B23A2E", narDark: "#8F2D23", bogaz: "#2F6B6B", lamp: "#E9C46A", mist: "#DAD8CC" },
  },
  bar: {
    name: "Gece yarısı",
    font: "Unbounded",
    shape: { full: "9999px", lg: "14px" },
    colors: { paper: "#EEF0F4", ink: "#14182B", dusk: "#23294A", nar: "#B8396B", narDark: "#952D57", bogaz: "#2E6E8E", lamp: "#F2A65A", mist: "#D7DAE4" },
  },
  patisserie: {
    name: "Pastane vitrini",
    font: "Playfair Display",
    shape: { full: "9999px", lg: "26px" },
    colors: { paper: "#FBF3F2", ink: "#3A1F2B", dusk: "#4F2D3C", nar: "#B83D66", narDark: "#9A3054", bogaz: "#3A7A6C", lamp: "#F3C98B", mist: "#EFDCDD" },
  },
  museum: {
    name: "Taş galeri",
    font: "Bodoni Moda",
    shape: { full: "0px", lg: "0px" },
    colors: { paper: "#F2F0EA", ink: "#1F2328", dusk: "#2F353C", nar: "#8C5A2B", narDark: "#6E4520", bogaz: "#35596E", lamp: "#D9B36C", mist: "#DCD8CE" },
  },
  cinema: {
    name: "Yeşilçam salonu",
    font: "Limelight",
    shape: { full: "5px", lg: "4px" },
    colors: { paper: "#F1ECE4", ink: "#2A0F12", dusk: "#3E1A1E", nar: "#B8242A", narDark: "#961C21", bogaz: "#2F5D62", lamp: "#F5C542", mist: "#DFD5CB" },
  },
  theater: {
    name: "Kadife perde",
    font: "Abril Fatface",
    shape: { full: "2px", lg: "2px" },
    colors: { paper: "#F4EFE6", ink: "#1B1F3B", dusk: "#2B3157", nar: "#8E2C48", narDark: "#72223A", bogaz: "#3A6B5A", lamp: "#E3B85C", mist: "#DDD6CA" },
  },
  scenic: {
    name: "Boğaz akşamı",
    font: "Marcellus",
    shape: { full: "9999px", lg: "22px" },
    colors: { paper: "#EEF4F4", ink: "#0F2A33", dusk: "#1D3F4A", nar: "#B44A28", narDark: "#943C1F", bogaz: "#1B6670", lamp: "#F2B544", mist: "#D3E1E1" },
  },
  romantic: {
    name: "Nar çiçeği",
    font: "Yeseva One",
    shape: { full: "9999px", lg: "8px" },
    colors: { paper: "#F5F1F3", ink: "#2B1630", dusk: "#3D2445", nar: "#C2253F", narDark: "#9E1B32", bogaz: "#1F5F6B", lamp: "#F0B04A", mist: "#DDD3DC" },
  },
};

export const DEFAULT_THEME = "romantic";

const VARS = { paper: "paper", ink: "ink", dusk: "dusk", nar: "nar", narDark: "nar-dark", bogaz: "bogaz", lamp: "lamp", mist: "mist" };

// "#C2253F" -> "194 37 63" (Tailwind'in saydamlık eki için kanal biçimi)
export function channels(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

export function themeFor(category) {
  return THEMES[category] || THEMES[DEFAULT_THEME];
}

// Durak rozeti gibi tek renkli işaretler için: kategorinin vurgu rengi
export function accentFor(category) {
  return themeFor(category).colors.nar;
}

const loadedFonts = new Set(["Yeseva One"]); // index.html'de zaten yüklü

function loadFont(family) {
  if (loadedFonts.has(family) || typeof document === "undefined") return;
  loadedFonts.add(family);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}&display=swap`;
  document.head.appendChild(link);
}

export function applyTheme(category) {
  if (typeof document === "undefined") return;
  const theme = themeFor(category);
  const root = document.documentElement;
  for (const [key, name] of Object.entries(VARS)) root.style.setProperty(`--c-${name}`, channels(theme.colors[key]));
  root.style.setProperty("--r-full", theme.shape.full);
  root.style.setProperty("--r-lg", theme.shape.lg);
  loadFont(theme.font);
  root.style.setProperty("--font-display", `"${theme.font}"`);
  root.dataset.theme = THEMES[category] ? category : DEFAULT_THEME;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.colors.ink);
}
