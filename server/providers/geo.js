// İki nokta arasındaki kuş uçuşu mesafe (metre).
function distanceMeters(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

// Sağlayıcı kaynaklı, kullanıcıya gösterilebilir hata.
class ProviderError extends Error {
  constructor(message, { code, status = 502 } = {}) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

module.exports = { distanceMeters, ProviderError };
