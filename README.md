# DateFinder

Bir semt yaz, çevresindeki kafe, restoran, bar, müze, sinema, tiyatro ve manzara noktalarını bul, sürükle-bırak ile akşamın rotasını kur.

![DateFinder masaüstü görünümü: Karaköy'deki kafeler ve üç duraklı bir akşam rotası](docs/ekran-masaustu.png)

## Neler yapabiliyor

- **Mekân arama:** Semt adıyla arama; kafe, restoran, bar, pastane, müze, sinema, tiyatro, manzara ve romantik kategorileri.
- **Kategori temaları:** Her kategorinin kendi renkleri, yazı tipi, köşe şekilleri ve arka plan sahnesi var: Kafe'de yükselen kahve buharı, Bar'da kabarcıklar, Sinema'da akan film şeridi ve salon ampulleri, Tiyatro'da sallanan perde ve spot ışığı, Manzara'da Boğaz dalgaları ve martılar… Kategori seçilince sayfa ona bürünür. Rotadaki her durak kendi kategorisinin renginde; durak rozeti temaya göre elmas, altıgen ya da bilet şeklini alır. Sistemde "hareketi azalt" açıksa sahneler durur. Temalar `client/src/themes.js` içinde; testler her temada yazıların okunabilir olduğunu kontrol eder.
- **İki veri kaynağı:** Puan ve yorumlar için Google, ücretsiz kullanım için OpenStreetMap. Kaynak arayüzden seçilir; Google hata verirse tek tıkla OpenStreetMap ile aranabilir.
- **Rezervasyon ve menü:** Google mekânlarında yorum özeti açılınca rezervasyon alıp almadığı, neler servis ettiği (akşam yemeği, şarap, vejetaryen seçenek…), kısa tanıtım ve menüyle iletişim bilgilerinin bulunduğu Google Maps sayfası görünür; bunlar yorumlarla aynı istekte gelir, ek ücret ya da hak harcamaz. OpenStreetMap mekânlarında girilmişse mutfak türü, rezervasyon durumu, menü linki, web sitesi ve telefon görünür. Menünün kendisi hiçbir kaynakta yok.
- **Akşamın rotası:** Mekânları rotaya ekle, sürükleyerek sırala, not al, kaydet ve tek tıkla Google Maps'te yol tarifi olarak aç. Kayıtlı rotalar tekrar açılabilir.
- **Akşamın saatleri:** Buluşma saatini seç; her durağa varış ve çıkış saati, duraklar arası yürüme süresi ve akşamın ne zaman biteceği hesaplanır. Kalış süreleri mekân türüne göre gelir, durak durak değiştirilebilir.
- **Rota haritası:** Duraklar ve başlangıç noktası, zaman çizelgesindeki numaralarla haritada görünür; yürüyüş ve araba için gerçek yol çizgisi çizilir. Harita karoları OpenStreetMap'ten gelir (anahtarsız; [kullanım politikası](https://operations.osmfoundation.org/policies/tiles/) yoğun kullanıma izin vermez, yayına alınırsa ücretli bir karo sağlayıcısına geçilmeli).
- **Vardığında açık mı?** OpenStreetMap'te açılış saati girilmiş duraklar için plan saatleriyle karşılaştırılır: "22:30'a kadar açık", "22:30'da kapanıyor" ya da "Vardığında kapalı olabilir" uyarısı çıkar. Plan bugün için, buluşma saati geçtiyse yarın için hesaplanır. Okunamayan saat biçimlerinde ve Google mekânlarında uyarı gösterilmez.
- **Hava durumu:** Her durağa varış saatindeki sıcaklık ve yağış ihtimali [Open-Meteo](https://open-meteo.com)'dan gelir (anahtarsız, ticari olmayan kullanımda ücretsiz). Manzara, romantik ve açık oturma alanı olan duraklarda yağış ihtimali %50'yi geçerse uyarı çıkar.
- **Paylaşma:** Rota, saatler ve ulaşım seçimleri linkin içine yazılır; telefonda sistemin paylaşım menüsü, bilgisayarda kopyala ve WhatsApp seçenekleri. O anki konum linke girmez.
- **Duraklar arası ulaşım:** her yol için yürüyüş, toplu taşıma ya da araba seçilir; saatler seçilen yola göre kayar. Yürüyüşte gerçek yürüme rotasının süresi, arabada süre ve varış noktasına 500 m içindeki otoparklar, toplu taşımada süre görünür. Google açıksa toplu taşımada hat numaraları, yön, biniş durağı ve kalkış saati; arabada o saatteki trafikle süre de gelir.
- **Nereden çıkıyorsun?** İsteğe bağlı bir başlangıç adresi yazılırsa ilk durağa yol süresi ve yola çıkış saati tahmin edilir, Google Maps tarifi oradan başlar. Boş bırakılırsa tarif o anki konumdan başlar; çıkış saati için konum izni yalnızca istenirse sorulur ve konum kayda geçmez.
- **Yorum özeti (Google):** Mekânın Google yorumlarını yapay zekâ ile özetler: sevilenler, şikâyetler ve fiyat değerlendirmesi.
- **Favoriler, uzaklık ve açılış saatleri;** puan, yorum sayısı ya da uzaklığa göre sıralama.
- Mobil uyumlu arayüz, klavye ile kullanım ve azaltılmış hareket tercihi desteği.

<img src="docs/ekran-mobil.png" alt="DateFinder mobil görünümü" width="300">

## Veri kaynakları

|                          | Google                                   | OpenStreetMap                                    |
| ------------------------ | ---------------------------------------- | ------------------------------------------------ |
| Puan ve yorum sayısı     | Var                                      | Yok                                              |
| Yapay zekâ yorum özeti   | Var (OpenAI anahtarı da gerekir)         | Yok                                              |
| Açılış saatleri          | Şu an açık / kapalı                      | Haftalık saatler (girilmişse)                    |
| Maliyet                  | Aylık ücretsiz kota var, kart gerekir    | Ücretsiz, kart gerekmez                          |
| Toplu taşıma             | Hat numarası, yön, durak, kalkış saati   | Yaklaşık süre                                    |
| Araba süresi             | O saatteki trafikle                      | Trafiksiz                                        |
| Gerekli anahtar          | `GOOGLE_API_KEY`                         | `GEOAPIFY_KEY` (önerilir) ya da anahtarsız       |

**OpenStreetMap** aramaları `GEOAPIFY_KEY` varsa [Geoapify](https://www.geoapify.com) üzerinden yapılır (ücretsiz plan: günde 3.000 istek, kart istemez). Anahtar yoksa kamuya açık Nominatim ve Overpass sunucuları kullanılır; bunlar ücretsizdir ama sık sık yoğun olur ya da bazı ağları engeller.

**Google** için Google Cloud projesinde faturalandırma açık olmalı ve Geocoding API ile **Places API (New)** etkinleştirilmeli (eski "Places API" yeni projelerde açılamıyor); ulaşım bilgisi için Routes API de etkinleştirilmeli. Google her API için aylık ücretsiz kota verir; beklenmedik ücretlere karşı Google Cloud'da **Quotas** sayfasından günlük istek sınırı koymanız önerilir.

Uygulamanın kendi günlük sınırı da vardır: varsayılan olarak günde 100 Geocoding, 30 Places ve 100 Routes isteği. Bir arama ikisinden birer, yorum özeti sadece Places'tan bir hak harcar; toplu taşıma ya da araba için hesaplanan her yol bir Routes hakkı harcar (aynı yol 10 dakika önbellekte kalır). Routes sınırı dolarsa ya da Google ulaşım isteğini reddederse süreler ücretsiz kaynaktan gelir. Sınır dolunca uygulama Google'a istek atmaz ve OpenStreetMap ile aramayı önerir; kalan hak arayüzde Google seçeneğinin altında görünür. Sayaç `server/data/google-usage.json` dosyasında tutulur ve Google'ın kotalarıyla aynı anda, Pasifik saatiyle gece yarısı sıfırlanır.

Bu sınır isteğe bağlıdır: `.env` dosyasına `GOOGLE_DAILY_LIMIT=off` yazmak tamamen kapatır, sınır değişkenlerinden birine `off` ya da `0` yazmak sadece o API'nin sınırını kaldırır. Kapalıyken istekler sayılmaya devam eder ve arayüzde bugünkü kullanım görünür; bu durumda ücret koruması sadece Google Cloud'daki kota ayarına kalır.

## Kurulum

Gereken: [Node.js](https://nodejs.org) 18 veya üzeri.

```bash
git clone https://github.com/Swexop/datefinder.git
cd datefinder

# Sunucu
cd server
npm install
cp ../env.example .env    # anahtarlarını .env dosyasına yaz
npm start                 # http://localhost:4000

# İstemci (ayrı bir terminalde)
cd client
npm install
npm start                 # http://localhost:1234
```

Sadece ücretsiz OpenStreetMap ile denemek için `.env` dosyasına bir `GEOAPIFY_KEY` yazman yeterli. Google ve OpenAI anahtarları isteğe bağlıdır.

### Ortam değişkenleri (`server/.env`)

| Değişken         | Gerekli mi | Açıklama                                                               |
| ---------------- | ---------- | ---------------------------------------------------------------------- |
| `GEOAPIFY_KEY`   | Önerilir   | OpenStreetMap aramaları için. [Ücretsiz anahtar al](https://myprojects.geoapify.com) |
| `GOOGLE_API_KEY` | Hayır      | Google kaynağı için (Geocoding API + Places API (New))                 |
| `OPENAI_KEY`     | Hayır      | Google yorumlarının yapay zekâ özeti için                              |
| `GOOGLE_DAILY_LIMIT`         | Hayır | `off` yazılırsa uygulamanın günlük Google sınırı kapanır  |
| `GOOGLE_DAILY_LIMIT_GEOCODE` | Hayır | Uygulamanın günlük Geocoding sınırı, varsayılan `100`, `off` kapatır |
| `GOOGLE_DAILY_LIMIT_PLACES`  | Hayır | Uygulamanın günlük Places sınırı, varsayılan `30`, `off` kapatır |
| `GOOGLE_DAILY_LIMIT_ROUTES`  | Hayır | Uygulamanın günlük Routes (ulaşım) sınırı, varsayılan `100`, `off` kapatır |
| `PORT`           | Hayır      | Sunucu portu, varsayılan `4000`                                        |
| `CLIENT_ORIGIN`  | Hayır      | İstemcinin adresi (CORS), varsayılan `http://localhost:1234`           |

İstemci farklı bir sunucu adresi kullanacaksa: `API_URL=http://... npm start`.

### Testler

```bash
cd server && npm test   # sağlayıcı dönüşümleri ve uç doğrulamaları; dış servislere istek atmaz
cd client && npm test   # açılış saatleri, akşam planı, paylaşım linki
```

GitHub'a her gönderimde ve her pull request'te aynı testler Node 22 ve 24 ile çalışır, istemci de derlenir (`.github/workflows/ci.yml`).

## Proje yapısı

```
client/                 React 18 + Parcel arayüzü
  src/App.js            Uygulama durumu ve sayfa düzeni
  src/api.js            Sunucu istekleri
  src/components/       Arama paneli, mekân kartı, rota paneli, harita, kayıtlar
  src/openingHours.js   Açılış saatleri ve "vardığında açık mı"
  src/shareRoute.js     Paylaşım linki
  test/                 İstemci testleri (node:test)
server/                 Express sunucusu
  index.js              API uçları
  providers/google.js   Google Geocoding + Places API (New)
  providers/weather.js  Hava tahmini (Open-Meteo)
  providers/osm.js      Geoapify / Nominatim + Overpass
  providers/routing.js  Duraklar arası ulaşım (Google Routes, Geoapify)
  data/routes.json      Kayıtlı rotalar (çalışırken oluşur, git'e girmez)
  test/                 Sunucu testleri (node:test)
```

### API uçları

| Uç                              | Açıklama                                               |
| ------------------------------- | ------------------------------------------------------ |
| `GET /api/providers`            | Hangi veri kaynaklarının ayarlı olduğu                 |
| `POST /api/search`              | `{ location, category, source: "google" \| "osm" }`    |
| `GET /api/analyze-place/:id`    | Google mekânının yorumları ve yapay zekâ özeti         |
| `GET /api/weather?lat=&lng=&date=` | O günün ve ertesi günün saatlik tahmini (Open-Meteo) |
| `GET /api/geocode?q=`           | Adresi koordinata çevirir (OpenStreetMap; Google kotası harcanmaz) |
| `POST /api/leg`                 | `{ from, to, mode: "walk" \| "transit" \| "drive", departAt }`: süre, hatlar, otoparklar |
| `GET /api/routes`               | Kayıtlı rotalar                                        |
| `POST /api/save-route`          | `{ routeName, stops, notes }`                          |
| `DELETE /api/routes/:id`        | Rotayı sil                                             |

## Yayına alma

Üretimde sunucu derlenmiş arayüzü de kendisi sunar: tek servis, tek adres. En kolayı Docker:

```bash
docker build -t datefinder .
docker run -p 4000:4000 --env-file server/.env -v datefinder-data:/data datefinder
```

Docker olmadan:

```bash
cd client && npm ci && npm run build
cd ../server && npm ci --omit=dev && NODE_ENV=production node index.js
```

Render, Railway, Fly.io gibi bir serviste Dockerfile'ı gösterip şu ayarları verin:

| Ayar | Neden |
| --- | --- |
| `APP_PASSWORD` | Uygulama herkese açık olmasın, Google kotanızı başkaları harcamasın. Tarayıcı parolayı sorar; IP başına 15 dakikada 20 yanlış deneme hakkı var. Parola en az 16 karakter olmalı, yoksa sunucu başlamaz; rastgele bir parola için `openssl rand -base64 24`. |
| `DATA_DIR=/data` ve bu yola bağlı kalıcı disk | Kayıtlı rotalar ve Google sayacı yeniden başlatmada silinmesin |
| `TRUST_PROXY=1` | Servisin vekil sunucusu arkasında hız sınırları gerçek IP'yi görsün |
| API anahtarları | `server/.env` ile aynı değişkenler; imaja girmez (`.dockerignore`) |

Parola tarayıcının kendi giriş kutusuyla (HTTP Basic) sorulur, bu yüzden sadece HTTPS adreste kullanılmalı; bu servislerin hepsi HTTPS'i kendisi verir. Google Cloud'da anahtara **uygulama kısıtlaması** (sunucunun IP'si) ve **API kısıtlaması** (Geocoding, Places API (New), Routes) koymanız önerilir.

## Notlar

- Kayıtlar tek bir JSON dosyasında tutulur ve herkes aynı listeyi görür: uygulama kişisel ya da küçük bir grup için tasarlandı, kullanıcı hesabı yok.
- OpenStreetMap verileri © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright), ODbL lisanslıdır; arayüzde atıf gösterilir.
- Google verilerini kullanırken [Google Maps Platform kullanım şartlarına](https://cloud.google.com/maps-platform/terms) uyulmalıdır. Yorum özetleri sunucu belleğinde en fazla 24 saat tutulur.
- Arayüz stilleri geliştirme kolaylığı için Tailwind CDN ile yüklenir; yayına almadan önce Tailwind'i derleme adımına taşımak gerekir.

## Lisans

[MIT](LICENSE)
