// Extraction du code de connexion depuis un QR scanné (URL du QR ou code brut).
export function extractCode(text) {
  const t = String(text).trim();
  const fromUrl = t.match(/[?&]code=([A-Za-z0-9]{8})/);
  if (fromUrl) return fromUrl[1].toUpperCase();
  if (/^[A-Za-z0-9]{8}$/.test(t)) return t.toUpperCase();
  return null;
}
