const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/** «Martes 22, 4:10 p. m.» en la hora de Santo Domingo (UTC-4, sin horario de verano), a partir de un instante en UTC. */
export function momentText(isoUtc: string): string {
  const local = new Date(new Date(isoUtc).getTime() - 4 * 60 * 60 * 1000);
  const hour = local.getUTCHours();
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${DAYS[local.getUTCDay()]} ${local.getUTCDate()}, ${twelve}:${String(local.getUTCMinutes()).padStart(2, "0")} ${hour < 12 ? "a. m." : "p. m."}`;
}
