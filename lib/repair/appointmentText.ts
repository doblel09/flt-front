import { dayName, timeLabel } from "@/lib/availability/blocks";

/** «Miércoles 23, 11:00 a. m.» */
export function appointmentText(date: string, start: string): string {
  const day = dayName(date);
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${timeLabel(start)}`;
}
