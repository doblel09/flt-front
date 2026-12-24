"use client";

import { useEffect, useState } from "react";
import { useIsWide } from "@/components/panel/useMediaQuery";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getAgenda } from "@/lib/api/client";
import type { AvailabilityArea } from "@/lib/api/client";
import type { AgendaAppointmentDto, AgendaDto } from "@/lib/api/types";
import { areasFor } from "@/lib/auth/areas";
import { useSession } from "@/lib/auth/SessionProvider";
import { addDays, clock12, dayLabel, fullDate, longDate, parseIsoDate, toMinutes, weekdayShort } from "@/lib/availability/blocks";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const AREA_LABEL: Record<AvailabilityArea, string> = { intercom: "Intercomunicación", electronics: "Electrónicos" };
const AREA_SUBTITLE: Record<AvailabilityArea, string> = { intercom: "Visitas de intercomunicación", electronics: "Citas de electrónicos" };
const HOUR_PX = 64;

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; agenda: AgendaDto };

async function load(area: AvailabilityArea, from?: string): Promise<Load> {
  try {
    return { kind: "ready", agenda: await getAgenda(area, from) };
  } catch (e) {
    return { kind: "error", message: e instanceof ApiError ? e.message : GENERIC };
  }
}

/** Agenda semanal (010, diseño panel-agenda): las visitas de cada día, con el viaje y el margen entre ellas. */
export function AgendaView() {
  const { user } = useSession();
  const areas = (user ? areasFor(user.role) : []) as AvailabilityArea[];
  const [area, setArea] = useState<AvailabilityArea | null>(areas[0] ?? null);
  const [from, setFrom] = useState<string | undefined>(undefined);
  const [state, setState] = useState<Load>({ kind: "loading" });

  useEffect(() => {
    if (!area) return;
    let cancelled = false;
    void load(area, from).then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [area, from]);

  if (!area) return null;

  const move = (weeks: number) => {
    if (state.kind !== "ready") return;
    setState({ kind: "loading" });
    setFrom(addDays(state.agenda.from, 7 * weeks));
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Agenda</h1>
          {state.kind === "ready" ? (
            <p data-testid="agenda-rango" className="mt-1 text-gris">
              {AREA_SUBTITLE[area]}, del {parseIsoDate(state.agenda.from).day} al {longDate(state.agenda.to)}
            </p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button testId="agenda-anterior" variant="outline" compact disabled={state.kind !== "ready"} onClick={() => move(-1)}>
            Semana anterior
          </Button>
          <Button testId="agenda-siguiente" variant="outline" compact disabled={state.kind !== "ready"} onClick={() => move(1)}>
            Semana siguiente
          </Button>
        </div>
      </div>

      {areas.length > 1 ? (
        <div role="group" aria-label="Área" className="flex flex-wrap gap-2">
          {areas.map((a) => (
            <button
              key={a}
              type="button"
              data-testid={`agenda-area-${a}`}
              aria-pressed={a === area}
              onClick={() => {
                setState({ kind: "loading" });
                setFrom(undefined);
                setArea(a);
              }}
              className="min-h-11 rounded-md border border-azul px-4 font-semibold text-azul aria-pressed:bg-azul aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
            >
              {AREA_LABEL[a]}
            </button>
          ))}
        </div>
      ) : null}

      {state.kind === "loading" ? (
        <p data-testid="agenda-cargando" role="status" className="text-gris">
          Cargando la agenda…
        </p>
      ) : null}

      {state.kind === "error" ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorMessage testId="agenda-error">{state.message}</ErrorMessage>
          <Button
            testId="agenda-reintentar"
            onClick={() => {
              setState({ kind: "loading" });
              void load(area, from).then(setState);
            }}
          >
            Reintentar
          </Button>
        </div>
      ) : null}

      {state.kind === "ready" ? <Schedule agenda={state.agenda} /> : null}

      <ul data-testid="agenda-leyenda" className="flex flex-wrap gap-x-6 gap-y-2 text-gris">
        <li className="flex items-center gap-2">
          <span className="size-4 rounded-sm bg-azul" aria-hidden="true" />
          Confirmada
        </li>
        <li className="flex items-center gap-2">
          <span className="size-4 rounded-sm border-2 border-dashed border-ocre bg-white" aria-hidden="true" />
          Pendiente de aprobar
        </li>
        <li className="flex items-center gap-2">
          <span className="size-4 rounded-sm bg-borde" aria-hidden="true" />
          Viaje entre visitas
        </li>
      </ul>
    </div>
  );
}

/** Hoy en Santo Domingo, «2026-12-22». */
const todayText = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santo_Domingo" }).format(new Date());

/** Las horas que se dibujan: desde la primera apertura hasta el último cierre de la semana (de 8 a 5 si nada está publicado). */
function hoursOf(agenda: AgendaDto) {
  const blocks = agenda.days.flatMap((d) => d.blocks);
  const appointments = agenda.days.flatMap((d) => d.appointments);
  const starts = [...blocks.map((b) => toMinutes(b.start)), ...appointments.map((a) => toMinutes(a.start))];
  const ends = [...blocks.map((b) => toMinutes(b.end)), ...appointments.map((a) => toMinutes(a.end))];
  const first = Math.floor((starts.length ? Math.min(...starts) : 8 * 60) / 60);
  const last = Math.ceil((ends.length ? Math.max(...ends) : 17 * 60) / 60);
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  return { first, hours, height: hours.length * HOUR_PX };
}

type Hours = ReturnType<typeof hoursOf>;

function HourLabels({ grid }: { grid: Hours }) {
  return (
    <div className="relative" style={{ height: grid.height }}>
      {grid.hours.map((h, i) => (
        <span key={h} className="absolute right-2 -translate-y-1/2 text-sm text-gris" style={{ top: i * HOUR_PX }}>
          {i > 0 || h !== grid.first ? clock12(`${String(h).padStart(2, "0")}:00`) : ""}
        </span>
      ))}
    </div>
  );
}

function DayColumn({ day, grid }: { day: AgendaDto["days"][number]; grid: Hours }) {
  return (
    <div data-testid={`agenda-dia-${day.date}`} className={`relative border-l border-borde ${day.closed ? "bg-fondo" : ""}`} style={{ height: grid.height }}>
      {grid.hours.map((h, i) => (
        <div key={h} className="absolute inset-x-0 border-t border-borde" style={{ top: i * HOUR_PX }} />
      ))}
      {day.closed ? (
        <p data-testid={`agenda-cerrado-${day.date}`} className="absolute inset-x-0 top-2 text-center text-gris">
          Cerrado
        </p>
      ) : null}
      {day.appointments.map((a) => (
        <Visit key={a.id} appointment={a} first={grid.first} />
      ))}
    </div>
  );
}

/** La semana completa desde 768 px y un día a la vez en celular (RSP-06). */
function Schedule({ agenda }: { agenda: AgendaDto }) {
  return useIsWide() ? <Week agenda={agenda} /> : <OneDay agenda={agenda} />;
}

function Week({ agenda }: { agenda: AgendaDto }) {
  const grid = hoursOf(agenda);

  return (
    <div className="overflow-x-auto rounded-xl border border-borde bg-white">
      <div data-testid="agenda-semana" className="grid min-w-[720px] grid-cols-[56px_repeat(7,1fr)]">
        <div className="border-b border-borde" />
        {agenda.days.map((d) => (
          <div key={d.date} className="border-b border-l border-borde p-3 text-center font-semibold text-azul-oscuro">
            {dayLabel(d.date)}
          </div>
        ))}

        <HourLabels grid={grid} />
        {agenda.days.map((d) => (
          <DayColumn key={d.date} day={d} grid={grid} />
        ))}
      </div>
    </div>
  );
}

function OneDay({ agenda }: { agenda: AgendaDto }) {
  const grid = hoursOf(agenda);
  const today = todayText();
  const [picked, setPicked] = useState<string | null>(null);
  const dates = agenda.days.map((d) => d.date);
  const date = picked && dates.includes(picked) ? picked : dates.includes(today) ? today : dates[0];
  const index = dates.indexOf(date);
  const day = agenda.days[index];
  const visits = day.appointments.length;
  const summary = day.closed ? "Cerrado" : visits === 0 ? "Sin visitas" : `${visits} ${visits === 1 ? "visita" : "visitas"}`;
  const arrow = "flex min-h-12 w-12 items-center justify-center rounded-md border border-azul bg-white text-xl font-semibold text-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div data-testid="agenda-semana" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" data-testid="agenda-dia-anterior" aria-label="Día anterior" disabled={index === 0} onClick={() => setPicked(dates[index - 1])} className={arrow}>
          <span aria-hidden="true">‹</span>
        </button>
        <div className="text-center">
          <p data-testid="agenda-dia-actual" className="text-[17px] font-semibold text-azul-oscuro">
            {fullDate(date)}
            <span className="block text-sm font-normal text-gris">
              {date === today ? "Hoy · " : ""}
              {summary}
            </span>
          </p>
        </div>
        <button type="button" data-testid="agenda-dia-siguiente" aria-label="Día siguiente" disabled={index === dates.length - 1} onClick={() => setPicked(dates[index + 1])} className={arrow}>
          <span aria-hidden="true">›</span>
        </button>
      </div>

      <div role="group" aria-label="Días de la semana" className="grid grid-cols-7 gap-1">
        {dates.map((d) => {
          const { weekday, day: number } = parseIsoDate(d);
          const selected = d === date;
          return (
            <button
              key={d}
              type="button"
              data-testid={`agenda-selector-${d}`}
              aria-pressed={selected}
              aria-label={dayLabel(d)}
              onClick={() => setPicked(d)}
              className={`flex min-h-14 flex-col items-center justify-center rounded-lg border text-[13px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul ${selected ? "border-azul bg-azul text-white" : "border-borde bg-white text-azul-oscuro"}`}
            >
              <span>{weekdayShort(weekday)}</span>
              <span className="text-base font-semibold">{number}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-[48px_1fr] rounded-xl border border-borde bg-white py-3 pr-3">
        <HourLabels grid={grid} />
        <DayColumn day={day} grid={grid} />
      </div>
    </div>
  );
}

function Visit({ appointment: a, first }: { appointment: AgendaAppointmentDto; first: number }) {
  const px = (minutes: number) => ((minutes - first * 60) / 60) * HOUR_PX;
  const top = px(toMinutes(a.start));
  const height = ((toMinutes(a.end) - toMinutes(a.start)) / 60) * HOUR_PX;
  const pending = a.status === "Pending";
  return (
    <>
      {a.travelAndMarginMinutes ? (
        <div
          data-testid={`agenda-viaje-${a.id}`}
          className="absolute inset-x-1 rounded-md bg-borde px-2 py-1 text-sm text-gris"
          style={{ top: top - (a.travelAndMarginMinutes / 60) * HOUR_PX + 2, height: (a.travelAndMarginMinutes / 60) * HOUR_PX - 4 }}
        >
          <span className="font-semibold">Viaje y margen</span> {a.travelAndMarginMinutes} min
        </div>
      ) : null}
      <div
        data-testid={`agenda-cita-${a.id}`}
        data-status={a.status}
        className={`absolute inset-x-1 overflow-hidden rounded-md px-2 py-1 text-sm ${pending ? "border-2 border-dashed border-ocre bg-white text-ocre" : "bg-azul text-white"}`}
        style={{ top: top + 2, height: height - 4 }}
      >
        <p className="font-semibold">Evaluación</p>
        <p>
          {clock12(a.start)} a {clock12(a.end)}
        </p>
        <p>{pending ? "Pendiente de aprobar" : "Confirmada"}</p>
      </div>
    </>
  );
}
