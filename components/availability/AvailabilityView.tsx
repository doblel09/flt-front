"use client";

import { useEffect, useState } from "react";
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
import { cellLabel, checkBlocks, dayLabel, daysInRange, describeBlocks, longDate, timeLabel, weekdayShort } from "@/lib/availability/blocks";

const STATUS_LABEL: Record<AppointmentStatus, string> = { Pending: "Pendiente", Approved: "Aprobada", Rejected: "Rechazada", Cancelled: "Cancelada", Proposed: "Otra hora propuesta" };
const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const AREA_LABEL: Record<AvailabilityArea, string> = { intercom: "Intercomunicación", electronics: "Electrónicos" };
const MONDAY_TO_SATURDAY = [1, 2, 3, 4, 5, 6];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // lunes primero, como el diseño

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; calendar: AvailabilityDto };
type Pending = { dates: string[]; blocks: TimeBlockDto[] };
const DEFAULT_BLOCK: TimeBlockDto = { start: "08:00", end: "17:00" };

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

/** Disponibilidad (008, diseño panel-disponibilidad): las horas de los próximos 14 días; se eligen varios días en el calendario, sueltos o en rango (DIS-06). En electrónicos, de cada punto de recogida (024). */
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
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [rangeOn, setRangeOn] = useState(false);
  const [anchor, setAnchor] = useState<string | null>(null); // el primer día de un rango que espera su último día
  const [weekdays, setWeekdays] = useState<Set<number>>(new Set(MONDAY_TO_SATURDAY));
  const [blocks, setBlocks] = useState<TimeBlockDto[]>([{ ...DEFAULT_BLOCK }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [kept, setKept] = useState<KeptAppointmentDto[]>([]);
  const [pending, setPending] = useState<{ request: Pending; message: string } | null>(null);

  // Siempre en el orden del calendario, sin importar en qué orden se tocaron.
  const dates = calendar.days.map((d) => d.date).filter((date) => selected.has(date));
  const count = dates.length;
  const none = count === 0;

  const choose = (next: Set<string>) => {
    setSelected(next);
    // Con un solo día se edita ese día; con varios quedan las horas que ya se estaban editando.
    if (next.size === 1) setBlocks(copy(calendar.days.find((d) => next.has(d.date))?.blocks ?? []));
    setError(null);
    setNotice(null);
    setKept([]);
    setPending(null);
  };

  const tapDay = (date: string) => {
    if (!rangeOn) {
      const next = new Set(selected);
      if (!next.delete(date)) next.add(date);
      return choose(next);
    }
    if (anchor === null) {
      setAnchor(date);
      return choose(new Set([date]));
    }
    const [first, last] = anchor <= date ? [anchor, date] : [date, anchor];
    setAnchor(null);
    choose(new Set(daysInRange(calendar.days, first, last, weekdays)));
  };

  const clear = () => {
    setAnchor(null);
    choose(new Set());
  };

  const toggleRange = () => {
    setRangeOn((on) => !on);
    setAnchor(null); // la selección se conserva, solo cambia cómo se toca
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
        setPending({ request, message: confirmationText(request.dates.length, e) });
        return;
      }
      throw e;
    }
  }

  async function apply() {
    setPending(null);
    if (none) return;
    const problem = blocksProblem();
    if (problem) return setError(problem);

    if (count === 1) {
      await run(async () => {
        const saved = await ops.setDay(dates[0], blocks);
        onCalendar(saved);
        setKept(saved.keptAppointments);
        setNotice("Horas guardadas.");
      });
      return;
    }
    await run(() => sendRange({ dates, blocks }, false));
  }

  const applyLabel = none ? "Aplicar a los días elegidos" : count === 1 ? "Guardar este día" : `Aplicar a ${count} días`;
  const quiet = "min-h-11 rounded-md px-2.5 font-semibold text-azul underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:cursor-not-allowed disabled:text-gris disabled:no-underline";

  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 font-semibold text-azul-oscuro">
            <input type="checkbox" data-testid="disponibilidad-casilla-rango" checked={rangeOn} onChange={toggleRange} className="size-6 flex-none cursor-pointer accent-azul focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-azul" />
            Rango
          </label>
          <div className="flex items-center gap-2">
            <span data-testid="disponibilidad-elegidos" role="status" className="font-semibold text-azul-oscuro">
              {none ? "Ningún día elegido" : count === 1 ? "1 día elegido" : `${count} días elegidos`}
            </span>
            <button type="button" data-testid="disponibilidad-limpiar" disabled={none} onClick={clear} className={quiet}>
              Limpiar
            </button>
          </div>
        </div>

        <p data-testid="disponibilidad-modo-ayuda" className="text-sm text-gris">
          {rangeOn ? "Rango encendido: toca el primer y el último día." : "Toca cada día que quieras cambiar. Puedes elegir días salteados."}
        </p>

        {rangeOn ? (
          <fieldset data-testid="disponibilidad-semanas" className="mb-1">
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
                  className="min-h-11 min-w-14 rounded-full border border-borde-campo bg-white px-3.5 font-medium text-azul-oscuro aria-pressed:border-azul aria-pressed:bg-azul aria-pressed:font-semibold aria-pressed:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-azul"
                >
                  {weekdayShort(weekday)}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-sm text-gris">Dentro del rango, se saltan los días que apagues.</p>
          </fieldset>
        ) : null}

        {rangeOn && anchor ? (
          <p data-testid="disponibilidad-rango-estado" role="status" className="rounded-lg border border-azul bg-azul-claro px-3.5 py-2.5 font-semibold text-azul-oscuro">
            Elegiste el {dayLabel(anchor)}. Toca el último día del rango.
          </p>
        ) : null}
      </div>

      <ul data-testid="disponibilidad-calendario" aria-label="Próximos 14 días" className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7 lg:gap-2.5">
        {calendar.days.map((d) => {
          const on = selected.has(d.date);
          return (
            <li key={d.date}>
              <button
                type="button"
                data-testid={`disponibilidad-dia-${d.date}`}
                aria-pressed={on}
                aria-label={`${cellLabel(d.date)}, ${on ? "elegido" : "sin elegir"}, ${describeBlocks(d.blocks)}`}
                onClick={() => tapDay(d.date)}
                className="flex min-h-[76px] w-full flex-col items-start gap-1 rounded-lg border-2 border-borde-campo bg-white p-[7px] text-left text-azul-oscuro aria-pressed:border-azul aria-pressed:bg-azul-claro focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-azul lg:min-h-[84px] lg:p-[11px]"
              >
                <span className="flex items-center gap-1.5 text-[15px] font-semibold whitespace-nowrap">
                  <span aria-hidden="true" className={`inline-flex size-5 flex-none items-center justify-center rounded-[5px] border-2 ${on ? "border-azul bg-azul" : "border-borde-campo bg-white"}`}>
                    {on ? (
                      <svg data-testid={`disponibilidad-marca-${d.date}`} width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2.5 7.5L5.6 10.5L11.5 3.8" />
                      </svg>
                    ) : null}
                  </span>
                  {cellLabel(d.date)}
                </span>
                <span className={`text-sm ${d.blocks.length === 0 ? "text-gris" : ""}`}>{describeBlocks(d.blocks)}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="disponibilidad-editor-titulo" className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-4 lg:p-5">
        <h2 id="disponibilidad-editor-titulo" className="text-lg font-semibold text-azul-oscuro">
          Horas de los días elegidos
        </h2>

        {none ? (
          <p data-testid="disponibilidad-ayuda" className="text-sm text-gris">
            Elige al menos un día del calendario para cambiar sus horas.
          </p>
        ) : (
          <p data-testid="disponibilidad-fecha-elegida" className="text-azul-oscuro">
            {count === 1 ? "Horas de este día." : `Las mismas horas para los ${count} días elegidos.`}
          </p>
        )}

        <div className="flex flex-col gap-3">
          {blocks.map((block, index) => (
            <div key={index} data-testid={`disponibilidad-bloque-${index}`} className="flex flex-wrap items-end gap-3">
              <div className="min-w-[120px] flex-1">
                <Field testId={`disponibilidad-desde-${index}`} label="Desde" type="time" value={block.start} disabled={none} onChange={(e) => setBlock(index, { start: e.target.value })} className="disabled:border-[#E3E7F0] disabled:bg-[#E3E7F0] disabled:text-gris" />
              </div>
              <div className="min-w-[120px] flex-1">
                <Field testId={`disponibilidad-hasta-${index}`} label="Hasta" type="time" value={block.end} disabled={none} onChange={(e) => setBlock(index, { end: e.target.value })} className="disabled:border-[#E3E7F0] disabled:bg-[#E3E7F0] disabled:text-gris" />
              </div>
              <button
                type="button"
                data-testid={`disponibilidad-quitar-${index}`}
                aria-label={`Quitar el bloque ${index + 1}`}
                disabled={none}
                onClick={() => setBlocks((current) => current.filter((_, i) => i !== index))}
                className={quiet}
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
          <Button testId="disponibilidad-agregar" variant="outline" compact disabled={none} onClick={addBlock}>
            Agregar horas
          </Button>
          <Button testId="disponibilidad-cerrado" variant="outline" compact disabled={none} onClick={() => setBlocks([])}>
            Marcar como cerrado
          </Button>
        </div>
        <p className="-mt-1 text-sm text-gris">Las citas existentes se conservan.</p>

        {pending ? (
          <div data-testid="disponibilidad-confirmacion" role="alert" className="flex flex-col gap-3 rounded-lg border border-ocre bg-white p-3.5 text-azul-oscuro">
            <p>{pending.message}</p>
            <div className="flex flex-wrap gap-3">
              <Button testId="disponibilidad-reemplazar" compact loading={busy} onClick={() => void run(() => sendRange(pending.request, true))}>
                Reemplazar horas existentes
              </Button>
              <Button testId="disponibilidad-cancelar-reemplazo" variant="outline" compact onClick={() => setPending(null)}>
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
          <p data-testid="disponibilidad-aviso" role="status" className="rounded-[10px] border border-verde bg-white px-4 py-3 font-semibold text-verde">
            {notice}
          </p>
        ) : null}

        <Button testId="disponibilidad-aplicar" loading={busy} disabled={none} className="w-full lg:w-auto lg:self-start" onClick={() => void apply()}>
          {applyLabel}
        </Button>
      </section>
    </>
  );
}

/** El aviso de reemplazo, con los días que ya tienen horas (data de CONFIRMACION_REQUERIDA). */
function confirmationText(total: number, e: ApiError): string {
  const withHours = (e.data as { daysWithHours?: unknown } | undefined)?.daysWithHours;
  if (typeof withHours !== "number") return e.message;
  const who = withHours >= total ? `Los ${total} días elegidos ya tienen` : `${withHours} de los ${total} días elegidos ya ${withHours === 1 ? "tiene" : "tienen"}`;
  return `${who} horas. Si sigues, se reemplazan por las nuevas.`;
}
