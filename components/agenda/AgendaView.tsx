"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getAgenda } from "@/lib/api/client";
import type { AvailabilityArea } from "@/lib/api/client";
import type { AgendaAppointmentDto, AgendaDto } from "@/lib/api/types";
import { areasFor } from "@/lib/auth/areas";
import { useSession } from "@/lib/auth/SessionProvider";
import { addDays, clock12, dayLabel, longDate, parseIsoDate, toMinutes } from "@/lib/availability/blocks";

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

      {state.kind === "ready" ? <Week agenda={state.agenda} /> : null}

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

function Week({ agenda }: { agenda: AgendaDto }) {
  // Las horas que se dibujan: desde la primera apertura hasta el último cierre de la semana (de 8 a 5 si nada está publicado).
  const blocks = agenda.days.flatMap((d) => d.blocks);
  const appointments = agenda.days.flatMap((d) => d.appointments);
  const starts = [...blocks.map((b) => toMinutes(b.start)), ...appointments.map((a) => toMinutes(a.start))];
  const ends = [...blocks.map((b) => toMinutes(b.end)), ...appointments.map((a) => toMinutes(a.end))];
  const first = Math.floor((starts.length ? Math.min(...starts) : 8 * 60) / 60);
  const last = Math.ceil((ends.length ? Math.max(...ends) : 17 * 60) / 60);
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const height = hours.length * HOUR_PX;

  return (
    <div className="overflow-x-auto rounded-xl border border-borde bg-white">
      <div data-testid="agenda-semana" className="grid min-w-[720px] grid-cols-[56px_repeat(7,1fr)]">
        <div className="border-b border-borde" />
        {agenda.days.map((d, i) => (
          <div key={d.date} className={`border-b border-l border-borde p-3 text-center font-semibold ${i === 0 ? "text-azul-oscuro" : "text-azul-oscuro"}`}>
            {dayLabel(d.date)}
          </div>
        ))}

        <div className="relative" style={{ height }}>
          {hours.map((h, i) => (
            <span key={h} className="absolute right-2 -translate-y-1/2 text-sm text-gris" style={{ top: i * HOUR_PX }}>
              {i > 0 || h !== first ? clock12(`${String(h).padStart(2, "0")}:00`) : ""}
            </span>
          ))}
        </div>
        {agenda.days.map((d) => (
          <div key={d.date} data-testid={`agenda-dia-${d.date}`} className={`relative border-l border-borde ${d.closed ? "bg-fondo" : ""}`} style={{ height }}>
            {hours.map((h, i) => (
              <div key={h} className="absolute inset-x-0 border-t border-borde" style={{ top: i * HOUR_PX }} />
            ))}
            {d.closed ? (
              <p data-testid={`agenda-cerrado-${d.date}`} className="absolute inset-x-0 top-2 text-center text-gris">
                Cerrado
              </p>
            ) : null}
            {d.appointments.map((a) => (
              <Visit key={a.id} appointment={a} first={first} />
            ))}
          </div>
        ))}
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
