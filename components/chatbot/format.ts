// Santo Domingo está en UTC-4 todo el año: la fecha se calcula a mano, sin depender de la zona del equipo.
const OFFSET_MS = -4 * 3_600_000;
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «2026-12-20T15:00:00Z» → «20 dic 2026» (día en Santo Domingo). */
export function formatShortDate(iso: string): string {
  const at = new Date(new Date(iso).getTime() + OFFSET_MS);
  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear()}`;
}
