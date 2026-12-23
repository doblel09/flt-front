import type { TimeBlockDto } from "@/lib/api/types";

/** Lo mismo que valida el servidor (DIS-01); aquí solo para avisar antes de enviar. */
export type BlockProblem = "none" | "empty" | "end-not-after-start" | "overlap";

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export function checkBlocks(blocks: TimeBlockDto[]): BlockProblem {
  if (blocks.some((b) => !/^\d{1,2}:\d{2}$/.test(b.start) || !/^\d{1,2}:\d{2}$/.test(b.end))) return "empty";
  if (blocks.some((b) => toMinutes(b.end) <= toMinutes(b.start))) return "end-not-after-start";

  const sorted = [...blocks].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  for (let i = 1; i < sorted.length; i++) if (toMinutes(sorted[i].start) < toMinutes(sorted[i - 1].end)) return "overlap";
  return "none";
}

/** «08:00» → «8:00»; «17:00» → «5:00» (como el diseño: 12 horas, sin a. m. ni p. m.). */
export function clock12(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")}`;
}

/** «8:00 a 5:00», varios bloques separados por « · », o «Cerrado». */
export const describeBlocks = (blocks: TimeBlockDto[]) =>
  blocks.length === 0 ? "Cerrado" : blocks.map((b) => `${clock12(b.start)} a ${clock12(b.end)}`).join(" · ");

const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Una fecha «2026-12-22» sin pasar por zonas horarias: el día es el que dice el texto. */
export function parseIsoDate(iso: string): { year: number; month: number; day: number; weekday: number } {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day, weekday: new Date(year, month - 1, day).getDay() };
}

export const weekdayShort = (weekday: number) => WEEKDAYS[weekday];

/** «Mar 22». */
export function dayLabel(iso: string): string {
  const { day, weekday } = parseIsoDate(iso);
  return `${WEEKDAYS[weekday]} ${day}`;
}

/** «22 de diciembre». */
export function longDate(iso: string): string {
  const { day, month } = parseIsoDate(iso);
  return `${day} de ${MONTHS[month - 1]}`;
}

/** «Mar 22 de dic.» (para las listas Del y Al). */
export function optionLabel(iso: string): string {
  const { day, month, weekday } = parseIsoDate(iso);
  return `${WEEKDAYS[weekday]} ${day} de ${MONTHS[month - 1].slice(0, 3)}.`;
}

/** Los días de la lista entre dos fechas (incluidas) que caen en esos días de la semana. */
export function daysInRange(days: { date: string }[], from: string, to: string, weekdays: Set<number>): string[] {
  return days.map((d) => d.date).filter((date) => date >= from && date <= to && weekdays.has(parseIsoDate(date).weekday));
}
