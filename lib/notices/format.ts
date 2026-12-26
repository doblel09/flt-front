// Santo Domingo está en UTC-4 todo el año (sin horario de verano). Se calcula a mano, sin depender de la zona del equipo.
const OFFSET_MS = -4 * 3_600_000;
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «26 dic 2026, 10:42 a. m.» en la hora de Santo Domingo, a partir de un instante en UTC (diseño orden-aviso-*). */
export function noticeDate(isoUtc: string): string {
  const at = new Date(new Date(isoUtc).getTime() + OFFSET_MS);
  const hour = at.getUTCHours();
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const minutes = String(at.getUTCMinutes()).padStart(2, "0");
  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear()}, ${hour12}:${minutes} ${hour < 12 ? "a. m." : "p. m."}`;
}

export const attemptsText = (attempts: number) => (attempts === 1 ? "1 intento" : `${attempts} intentos`);
