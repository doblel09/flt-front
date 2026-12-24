/**
 * TIE-08: el enlace «Ver en el mapa» de un punto de recogida, o null si no hay una ubicación válida.
 * Solo se arma con números finitos dentro de su rango: nunca sale un enlace roto («undefined,undefined») ni texto ajeno en la URL.
 */
export function pickupMapLink(latitude: unknown, longitude: unknown): string | null {
  if (typeof latitude !== "number" || typeof longitude !== "number") return null;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}
