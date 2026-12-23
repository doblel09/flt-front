"use client";

import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import {
  ApiError,
  applyAvailabilityRange,
  applyPickupAvailabilityRange,
  getAvailability,
  getPickupAvailability,
  getPickupPoints,
  setAvailabilityDay,
  setPickupAvailabilityDay,
} from "@/lib/api/client";
import type { AvailabilityArea } from "@/lib/api/client";
import type { AppointmentStatus, ApplyRangeRequest, AvailabilityDto, KeptAppointmentDto, PickupPointDto, RangeResultDto, TimeBlockDto } from "@/lib/api/types";
import { areasFor } from "@/lib/auth/areas";
import { useSession } from "@/lib/auth/SessionProvider";
import { checkBlocks, dayLabel, daysInRange, describeBlocks, longDate, optionLabel, timeLabel, weekdayShort } from "@/lib/availability/blocks";

const STATUS_LABEL: Record<AppointmentStatus, string> = { Pending: "Pendiente", Approved: "Aprobada", Rejected: "Rechazada", Cancelled: "Cancelada", Proposed: "Otra hora propuesta" };
const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const AREA_LABEL: Record<AvailabilityArea, string> = { intercom: "Intercomunicación", electronics: "Electrónicos" };
const MONDAY_TO_SATURDAY = [1, 2, 3, 4, 5, 6];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // lunes primero, como el diseño

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; calendar: AvailabilityDto };
type Mode = "day" | "range";
type Pending = { from: string; to: string; weekdays: number[]; blocks: TimeBlockDto[] };

const copy = (blocks: TimeBlockDto[]) => blocks.map((b) => ({ ...b }));

/** Qué se publica: las horas de un área o, en electrónicos, las de un punto de recogida (DIS-03). */
type Scope = { area: AvailabilityArea; pointId: string | null };

type Ops = {
  setDay: (date: string, blocks: TimeBlockDto[]) => Promise<AvailabilityDto>;
  applyRange: (body: ApplyRangeRequest) => Promise<RangeResultDto>;
};

const opsFor = ({ area, pointId }: Scope): Ops =>
  pointId
    ? { setDay: (date, blocks) => setPickupAvailabilityDay(pointId, date, blocks), applyRange: (body) => applyPickupAvailabilityRange(pointId, body) }
    : { setDay: (date, blocks) => setAvailabilityDay(area, date, blocks), applyRange: (body) => applyAvailabilityRange(area, body) };

async function load({ area, pointId }: Scope): Promise<Load> {
  try {
    return { kind: "ready", calendar: await (pointId ? getPickupAvailability(pointId) : getAvailability(area)) };
  } catch (e) {
    return { kind: "error", message: e instanceof ApiError ? e.message : GENERIC };
  }
}

type Points = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; list: PickupPointDto[] };

/** Disponibilidad (008, diseño panel-disponibilidad): las horas de los próximos 14 días, por día o por rango. En electrónicos, de cada punto de recogida (024). */
export function AvailabilityView({ initialPointId = null }: { initialPointId?: string | null }) {
  const { user } = useSession();
  const areas = (user ? areasFor(user.role) : []) as AvailabilityArea[];
  const [area, setArea] = useState<AvailabilityArea | null>(initialPointId && areas.includes("electronics") ? "electronics" : (areas[0] ?? null));
  const [chosenPoint, setChosenPoint] = useState<string | null>(initialPointId);
  const [points, setPoints] = useState<Points>({ kind: "loading" });
  const [state, setState] = useState<Load>({ kind: "loading" });

  const fetchPoints = () =>
    getPickupPoints().then(
      (list): Points => ({ kind: "ready", list }),
      (e): Points => ({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC }),
    );

  const loadPoints = () => {
    setPoints({ kind: "loading" });
    void fetchPoints().then(setPoints);
  };

  // Los puntos solo hacen falta si quien mira tiene electrónicos; se cargan una vez al abrir.
  const hasElectronics = areas.includes("electronics");
  useEffect(() => {
    if (!hasElectronics) return;
    let cancelled = false;
    void fetchPoints().then((next) => {
      if (!cancelled) setPoints(next);
    });
    return () => {
      cancelled = true;
    };
  }, [hasElectronics]);

  const pointId =
    area !== "electronics" || points.kind !== "ready" ? null : (points.list.find((p) => p.id === chosenPoint) ?? points.list[0])?.id ?? null;
  const needsPoint = area === "electronics";

  useEffect(() => {
    if (!area || (needsPoint && !pointId)) return;
    let cancelled = false;
    void load({ area, pointId }).then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [area, pointId, needsPoint]);

  if (!area) return null;

  const changeArea = (next: AvailabilityArea) => {
    if (next === area) return;
    setState({ kind: "loading" });
    setArea(next);
  };

  const changePoint = (id: string) => {
    if (id === pointId) return; // el mismo punto: no hay nada que volver a cargar
    setState({ kind: "loading" });
    setChosenPoint(id);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 data-testid="disponibilidad-titulo" className="font-titulo text-3xl font-bold text-azul-oscuro">
          Disponibilidad
        </h1>
        {state.kind === "ready" ? (
          <p data-testid="disponibilidad-rango" className="mt-1 text-gris">
            Del {longDate(state.calendar.from)} al {longDate(state.calendar.to)}. Los clientes solo ven las horas que publiques.
          </p>
        ) : null}
      </div>

      {areas.length > 1 ? (
        <div role="group" aria-label="Área" className="flex flex-wrap gap-2">
          {areas.map((a) => (
            <button
              key={a}
              type="button"
              data-testid={`disponibilidad-area-${a}`}
              aria-pressed={a === area}
              onClick={() => changeArea(a)}
              className="min-h-11 rounded-md border border-azul px-4 font-semibold text-azul aria-pressed:bg-azul aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
            >
              {AREA_LABEL[a]}
            </button>
          ))}
        </div>
      ) : null}

      {needsPoint && points.kind === "loading" ? (
        <p data-testid="disponibilidad-puntos-cargando" role="status" className="text-gris">
          Cargando puntos de recogida…
        </p>
      ) : null}

      {needsPoint && points.kind === "error" ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorMessage testId="disponibilidad-puntos-error">{points.message}</ErrorMessage>
          <Button testId="disponibilidad-puntos-reintentar" onClick={loadPoints}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {needsPoint && points.kind === "ready" && points.list.length === 0 ? (
        <p data-testid="disponibilidad-sin-puntos" className="rounded-lg border border-borde bg-white p-4 text-gris">
          Aún no hay puntos de recogida. El administrador los crea en «Puntos de recogida».
        </p>
      ) : null}

      {needsPoint && points.kind === "ready" && points.list.length > 0 ? (
        <div role="group" aria-label="Punto de recogida" className="flex flex-wrap gap-2">
          {points.list.map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`disponibilidad-punto-${p.id}`}
              aria-pressed={p.id === pointId}
              onClick={() => changePoint(p.id)}
              className="min-h-11 rounded-md border border-azul px-4 font-semibold text-azul aria-pressed:bg-azul aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
            >
              {p.name}
              {p.isActive ? "" : " (inactivo)"}
            </button>
          ))}
        </div>
      ) : null}

      {state.kind === "loading" && !(needsPoint && (points.kind !== "ready" || !pointId)) ? (
        <p data-testid="disponibilidad-cargando" role="status" className="text-gris">
          Cargando disponibilidad…
        </p>
      ) : null}

      {state.kind === "error" ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorMessage testId="disponibilidad-error">{state.message}</ErrorMessage>
          <Button
            testId="disponibilidad-reintentar"
            onClick={() => {
              setState({ kind: "loading" });
              void load({ area, pointId }).then(setState);
            }}
          >
            Reintentar
          </Button>
        </div>
      ) : null}

      {state.kind === "ready" && (!needsPoint || pointId) ? (
        <Editor key={`${area}-${pointId}`} ops={opsFor({ area, pointId })} calendar={state.calendar} onCalendar={(calendar) => setState({ kind: "ready", calendar })} />
      ) : null}
    </div>
  );
}

function Editor({ ops, calendar, onCalendar }: { ops: Ops; calendar: AvailabilityDto; onCalendar: (calendar: AvailabilityDto) => void }) {
  const [mode, setMode] = useState<Mode>("day");
  const [selected, setSelected] = useState(calendar.days[0].date);
  const [from, setFrom] = useState(calendar.from);
  const [to, setTo] = useState(calendar.to);
  const [weekdays, setWeekdays] = useState<Set<number>>(new Set(MONDAY_TO_SATURDAY));
  const [blocks, setBlocks] = useState<TimeBlockDto[]>(copy(calendar.days[0].blocks));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [kept, setKept] = useState<KeptAppointmentDto[]>([]);
  const [pending, setPending] = useState<{ request: Pending; message: string } | null>(null);
  const modeId = useId();

  const affected = daysInRange(calendar.days, from, to, weekdays);
  const inRange = new Set(mode === "range" ? affected : []);

  const selectDay = (date: string) => {
    setMode("day");
    setSelected(date);
    setBlocks(copy(calendar.days.find((d) => d.date === date)?.blocks ?? []));
    setError(null);
    setNotice(null);
    setPending(null);
  };

  const setBlock = (index: number, patch: Partial<TimeBlockDto>) => setBlocks((current) => current.map((b, i) => (i === index ? { ...b, ...patch } : b)));

  const addBlock = () =>
    setBlocks((current) => {
      if (current.length === 0) return [{ start: "08:00", end: "12:00" }];
      const start = current[current.length - 1].end;
      const [h, m] = start.split(":").map(Number);
      const end = h + 4 >= 24 ? "23:59" : `${String(h + 4).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      return [...current, { start, end }];
    });

  const blocksProblem = (): string | null => {
    switch (checkBlocks(blocks)) {
      case "empty":
        return "Completa las horas de cada bloque.";
      case "end-not-after-start":
        return "La hora final debe ser mayor que la inicial.";
      case "overlap":
        return "Hay horas que se cruzan. Revisa los bloques.";
      default:
        return null;
    }
  };

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    setKept([]);
    try {
      await action();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  }

  async function sendRange(request: Pending, confirmReplace: boolean) {
    try {
      const result = await ops.applyRange({ ...request, ...(confirmReplace ? { confirmReplace: true } : {}) });
      onCalendar(result.availability);
      setKept(result.availability.keptAppointments);
      setPending(null);
      setNotice(`Horas aplicadas a ${result.daysChanged} ${result.daysChanged === 1 ? "día" : "días"}.`);
    } catch (e) {
      // Reemplazar horas que ya existen pide confirmar: no cambió nada todavía.
      if (e instanceof ApiError && e.code === "CONFIRMACION_REQUERIDA") {
        setPending({ request, message: e.message });
        return;
      }
      throw e;
    }
  }

  async function apply() {
    setPending(null);
    const problem = blocksProblem();

    if (mode === "day") {
      if (problem) return setError(problem);
      await run(async () => {
        const saved = await ops.setDay(selected, blocks);
        onCalendar(saved);
        setKept(saved.keptAppointments);
        setNotice("Horas guardadas.");
      });
      return;
    }

    if (from > to) return setError("La fecha final no puede ser anterior a la inicial.");
    if (weekdays.size === 0) return setError("Elige al menos un día de la semana.");
    if (affected.length === 0) return setError("Ningún día del rango cae en los días de la semana elegidos.");
    if (problem) return setError(problem);
    await run(() => sendRange({ from, to, weekdays: [...weekdays].sort(), blocks }, false));
  }

  const applyLabel = mode === "day" ? "Guardar este día" : `Aplicar a ${affected.length} ${affected.length === 1 ? "día" : "días"}`;

  return (
    <>
      <ul data-testid="disponibilidad-calendario" className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
        {calendar.days.map((d) => {
          const pressed = mode === "day" ? d.date === selected : inRange.has(d.date);
          return (
            <li key={d.date}>
              <button
                type="button"
                data-testid={`disponibilidad-dia-${d.date}`}
                aria-pressed={pressed}
                onClick={() => selectDay(d.date)}
                className="flex min-h-[72px] w-full flex-col items-start gap-0.5 rounded-lg border border-borde bg-white p-3 text-left text-azul-oscuro aria-pressed:border-azul aria-pressed:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
              >
                <span className="font-semibold">{dayLabel(d.date)}</span>
                <span className={d.blocks.length === 0 ? "text-gris" : ""}>{describeBlocks(d.blocks)}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <section className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Horas para varios días</h2>
          <div role="group" aria-label="Qué días cambiar" className="flex gap-2">
            {(["day", "range"] as const).map((m) => (
              <button
                key={m}
                type="button"
                data-testid={`disponibilidad-modo-${m === "day" ? "dia" : "rango"}`}
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                  setNotice(null);
                  setPending(null);
                }}
                className="min-h-11 rounded-md border border-azul px-4 font-semibold text-azul aria-pressed:bg-azul aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
              >
                {m === "day" ? "Un día" : "Un rango de días"}
              </button>
            ))}
          </div>
        </div>

        {mode === "day" ? (
          <p data-testid="disponibilidad-fecha-elegida" className="text-azul-oscuro">
            Horas del {longDate(selected)}.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <DateSelect id={`${modeId}-del`} testId="disponibilidad-del" label="Del" value={from} days={calendar.days.map((d) => d.date)} onChange={setFrom} />
              <DateSelect id={`${modeId}-al`} testId="disponibilidad-al" label="Al" value={to} days={calendar.days.map((d) => d.date)} onChange={setTo} />
            </div>
            <fieldset>
              <legend className="mb-2 font-semibold text-azul-oscuro">Solo estos días</legend>
              <div className="flex flex-wrap gap-2">
                {WEEK_ORDER.map((weekday) => (
                  <button
                    key={weekday}
                    type="button"
                    data-testid={`disponibilidad-semana-${weekday}`}
                    aria-pressed={weekdays.has(weekday)}
                    onClick={() =>
                      setWeekdays((current) => {
                        const next = new Set(current);
                        if (!next.delete(weekday)) next.add(weekday);
                        return next;
                      })
                    }
                    className="min-h-11 min-w-14 rounded-md border border-azul px-3 font-semibold text-azul aria-pressed:bg-azul aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
                  >
                    {weekdayShort(weekday)}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {blocks.map((block, index) => (
            <div key={index} data-testid={`disponibilidad-bloque-${index}`} className="flex flex-wrap items-end gap-3">
              <div className="w-36">
                <Field testId={`disponibilidad-desde-${index}`} label="Desde" type="time" value={block.start} onChange={(e) => setBlock(index, { start: e.target.value })} />
              </div>
              <div className="w-36">
                <Field testId={`disponibilidad-hasta-${index}`} label="Hasta" type="time" value={block.end} onChange={(e) => setBlock(index, { end: e.target.value })} />
              </div>
              <button
                type="button"
                data-testid={`disponibilidad-quitar-${index}`}
                aria-label={`Quitar el bloque ${index + 1}`}
                onClick={() => setBlocks((current) => current.filter((_, i) => i !== index))}
                className="min-h-12 rounded-md px-2 font-medium text-azul underline focus-visible:outline-2 focus-visible:outline-azul"
              >
                Quitar
              </button>
            </div>
          ))}
          {blocks.length === 0 ? (
            <p data-testid="disponibilidad-sin-horas" className="text-gris">
              Sin horas: el día queda cerrado.
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button testId="disponibilidad-agregar" variant="outline" onClick={addBlock}>
            Agregar horas
          </Button>
          <Button testId="disponibilidad-cerrado" variant="outline" onClick={() => setBlocks([])}>
            Marcar como cerrado
          </Button>
          <span className="text-gris">Las citas existentes se conservan.</span>
          <Button testId="disponibilidad-aplicar" loading={busy} className="ml-auto" onClick={() => void apply()}>
            {applyLabel}
          </Button>
        </div>

        {pending ? (
          <div data-testid="disponibilidad-confirmacion" role="alert" className="flex flex-col gap-3 rounded-lg border border-ocre bg-white p-4 text-azul-oscuro">
            <p>{pending.message}</p>
            <div className="flex flex-wrap gap-3">
              <Button testId="disponibilidad-reemplazar" loading={busy} onClick={() => void run(() => sendRange(pending.request, true))}>
                Reemplazar
              </Button>
              <Button testId="disponibilidad-cancelar-reemplazo" variant="outline" onClick={() => setPending(null)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : null}

        {kept.length > 0 ? (
          <div data-testid="disponibilidad-conservadas" role="status" className="rounded-lg border border-ocre bg-white p-4 text-azul-oscuro">
            <p className="font-semibold">
              {kept.length === 1 ? "Se conserva 1 cita fuera de las nuevas horas:" : `Se conservan ${kept.length} citas fuera de las nuevas horas:`}
            </p>
            <ul className="mt-2 list-disc pl-5">
              {kept.map((a) => (
                <li key={a.id}>
                  {dayLabel(a.date)}, {timeLabel(a.start)} a {timeLabel(a.end)} ({STATUS_LABEL[a.status]})
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {error ? <ErrorMessage testId="disponibilidad-error">{error}</ErrorMessage> : null}
        {notice ? (
          <p data-testid="disponibilidad-aviso" role="status" className="rounded-[10px] border border-verde bg-white px-5 py-3.5 font-semibold text-verde">
            {notice}
          </p>
        ) : null}
      </section>
    </>
  );
}

function DateSelect({ id, testId, label, value, days, onChange }: { id: string; testId: string; label: string; value: string; days: string[]; onChange: (value: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold text-azul-oscuro">
        {label}
      </label>
      <select
        id={id}
        data-testid={testId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-md border border-borde-campo bg-white px-3.5 text-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul"
      >
        {days.map((date) => (
          <option key={date} value={date}>
            {optionLabel(date)}
          </option>
        ))}
      </select>
    </div>
  );
}
