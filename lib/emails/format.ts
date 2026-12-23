// Santo Domingo está en UTC-4 todo el año (sin horario de verano). Se calcula a mano, sin depender de la zona del equipo.
const OFFSET_MS = -4 * 3_600_000;
const DAY_MS = 86_400_000;

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Un instante visto en Santo Domingo: se lee con los métodos getUTC*. */
const local = (date: Date) => new Date(date.getTime() + OFFSET_MS);

const dayNumber = (shifted: Date) => Math.floor(shifted.getTime() / DAY_MS);

function clock(shifted: Date): string {
  const hour = shifted.getUTCHours();
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(shifted.getUTCMinutes()).padStart(2, "0")} ${hour < 12 ? "a. m." : "p. m."}`;
}

/** «Hoy, 4:32 p. m.», «Ayer, 6:05 p. m.» o «7 de marzo, 12:00 p. m.» (con el año si no es el actual). */
export function formatLastAttempt(iso: string, now: Date = new Date()): string {
  const at = local(new Date(iso));
  const today = local(now);
  const daysAgo = dayNumber(today) - dayNumber(at);

  if (daysAgo === 0) return `Hoy, ${clock(at)}`;
  if (daysAgo === 1) return `Ayer, ${clock(at)}`;

  const year = at.getUTCFullYear() === today.getUTCFullYear() ? "" : ` de ${at.getUTCFullYear()}`;
  return `${at.getUTCDate()} de ${MONTHS[at.getUTCMonth()]}${year}, ${clock(at)}`;
}

const TEMPLATE_LABELS: Record<string, string> = {
  CreatePassword: "Crear contraseña",
  PasswordChanged: "Contraseña cambiada",
};

export const templateLabel = (template: string) => TEMPLATE_LABELS[template] ?? "Correo";

export const attemptsLabel = (attempts: number) => (attempts === 1 ? "1 intento" : `${attempts} intentos`);
