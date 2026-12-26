// Santo Domingo está en UTC-4 todo el año: la fecha se calcula a mano, sin depender de la zona del equipo.
const OFFSET_MS = -4 * 3_600_000;
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «2026-12-20T15:00:00Z» → «20 dic 2026» (día en Santo Domingo). */
export function formatShortDate(iso: string): string {
  const at = new Date(new Date(iso).getTime() + OFFSET_MS);
  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear()}`;
}

const DAY_MS = 86_400_000;
const dayNumber = (shifted: Date) => Math.floor(shifted.getTime() / DAY_MS);

/** «9:15 a. m.» (hora de Santo Domingo). */
function clock(shifted: Date): string {
  const hour = shifted.getUTCHours();
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(shifted.getUTCMinutes()).padStart(2, "0")} ${hour < 12 ? "a. m." : "p. m."}`;
}

/**
 * Día y hora de un borrador, en Santo Domingo. `style` «past» da «Hoy, 9:15 a. m.» / «Ayer, 3:15 p. m.»;
 * «date» siempre da el día («25 dic, 11:40 a. m.»); «future» da «hoy 3:15 p. m.» / «mañana 9:15 a. m.». Otro día: «24 dic, 11:40 a. m.».
 */
export function formatDraftMoment(iso: string, style: "past" | "future" | "date", now: Date = new Date()): string {
  const at = new Date(new Date(iso).getTime() + OFFSET_MS);
  const diff = dayNumber(at) - dayNumber(new Date(now.getTime() + OFFSET_MS));
  if (style === "date") return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}, ${clock(at)}`;
  if (diff === 0) return style === "past" ? `Hoy, ${clock(at)}` : `hoy ${clock(at)}`;
  if (style === "past" && diff === -1) return `Ayer, ${clock(at)}`;
  if (style === "future" && diff === 1) return `mañana ${clock(at)}`;
  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}, ${clock(at)}`;
}
