"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, findSlots, holdSlot } from "@/lib/api/client";
import type { CartItemDto, HoldDto, SlotDayDto, VisitQuoteDto } from "@/lib/api/types";
import { addDays, dayName, monthsLabel, parseIsoDate, timeLabel, toMinutes } from "@/lib/availability/blocks";
import { pesos } from "@/lib/visits/money";
import { getStoredQuote } from "@/lib/visits/quoteStore";

export type AppointmentChoice = { hold: HoldDto | null; quote: VisitQuoteDto };

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const WEEK = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

type Load =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "missing" }
  | { kind: "ready"; quote: VisitQuoteDto; days: SlotDayDto[]; status: VisitQuoteDto["status"] };

/** «2 h», «1 h 30 min», «45 min». */
function durationText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h > 0 ? `${h} h` : "", m > 0 ? `${m} min` : ""].filter(Boolean).join(" ");
}

const firstWithHours = (days: SlotDayDto[]) => days.find((d) => d.slots.length > 0)?.date ?? null;
const mondayFirst = (weekday: number) => (weekday + 6) % 7;

/**
 * Elegir fecha y hora de la visita (010, diseño reparar-3-cita): los próximos 14 días, las horas del día elegido y el cobro.
 * El cálculo de la distancia lo hizo la ubicación al pulsar «Continuar» (TAR-08) y está guardado en la pestaña: aquí solo se lee,
 * nunca se consulta. Sin ese cálculo se pide volver a la ubicación.
 * Al elegir una hora se aparta por 10 minutos. Si otro cliente la tomó antes, se muestran las horas que quedan sin salir del paso.
 */
export function AppointmentStep({
  latitude, longitude, onContinue, items, kind = "repair", locationHref = "/reparar/ubicacion", city,
  preferredDate, extra, continueLabel = "Continuar", continueBusy = false, continueDisabled = false, onChangeLocation,
}: {
  latitude: number;
  longitude: number;
  onContinue: (choice: AppointmentChoice) => void;
  /** El carrito de una compra (021): las horas duran lo que la instalación necesita y solo se cobra la distancia. */
  items?: CartItemDto[];
  kind?: "repair" | "equipment";
  /** A dónde lleva «Cambiar la ubicación». */
  locationHref?: string;
  /** La ciudad escrita en la ubicación, para el resumen de la visita. */
  city?: string;
  /** 028.5: el día que el cliente eligió en el chat. Se abre en él si tiene horas; si no, se avisa y se muestran los demás días. */
  preferredDate?: string | null;
  /** 028.5: lo que la pantalla agrega antes del botón (forma de pago y términos). */
  extra?: ReactNode;
  continueLabel?: string;
  continueBusy?: boolean;
  /** 028.5: la pantalla puede frenar el envío (por ejemplo, un producto agotado). */
  continueDisabled?: boolean;
  /** 028.5: si la ubicación vive en la misma pantalla, «Cambiar la ubicación» llama a esto en vez de navegar. */
  onChangeLocation?: () => void;
}) {
  const [state, setState] = useState<Load>({ kind: "loading" });
  const [days, setDays] = useState<SlotDayDto[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [held, setHeld] = useState<HoldDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async (): Promise<{ state: Load; days: SlotDayDto[] }> => {
    const quote = getStoredQuote(latitude, longitude, kind === "equipment" ? "Equipment" : undefined);
    if (!quote) return { state: { kind: "missing" }, days: [] };
    // Sin cobertura o sin medir no hay horas que pedir.
    if (quote.status !== "Covered") return { state: { kind: "ready", quote, days: [], status: quote.status }, days: [] };
    try {
      const slots = await (items ? findSlots(latitude, longitude, items) : findSlots(latitude, longitude));
      return { state: { kind: "ready", quote, days: slots.days, status: slots.status }, days: slots.days };
    } catch (e) {
      return { state: { kind: "error", message: e instanceof ApiError ? e.message : GENERIC }, days: [] };
    }
  }, [latitude, longitude, items, kind]);

  const apply = useCallback((result: { state: Load; days: SlotDayDto[] }) => {
    setDays(result.days);
    const wanted = preferredDate && result.days.find((d) => d.date === preferredDate)?.slots.length ? preferredDate : null;
    // Con día del chat sin horas no se elige ninguno: el aviso pide escoger otro.
    setSelected(wanted ?? (preferredDate ? null : firstWithHours(result.days)));
    setState(result.state);
  }, [preferredDate]);

  useEffect(() => {
    let cancelled = false;
    void fetchAll().then((result) => {
      if (!cancelled) apply(result);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchAll, apply]);

  const reload = () => {
    setState({ kind: "loading" });
    void fetchAll().then(apply);
  };

  async function choose(date: string, start: string) {
    setBusy(true);
    setError(null);
    try {
      setHeld(await (items ? holdSlot(latitude, longitude, date, start, held?.id, items) : holdSlot(latitude, longitude, date, start, held?.id)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
      // Otro cliente se quedó con la hora: se ofrecen las que quedan, sin perder lo demás.
      const fresh = e instanceof ApiError && e.code === "HORA_NO_DISPONIBLE" ? (e.data as { days?: SlotDayDto[] } | undefined)?.days : undefined;
      if (fresh) {
        setDays(fresh);
        setSelected((current) => (current && fresh.find((d) => d.date === current)?.slots.length ? current : firstWithHours(fresh)));
      }
    } finally {
      setBusy(false);
    }
  }

  if (state.kind === "loading")
    return (
      <p data-testid="cita-cargando" role="status" className="text-gris">
        Buscando horas disponibles…
      </p>
    );

  if (state.kind === "error")
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="cita-error-carga">{state.message}</ErrorMessage>
        <Button testId="cita-reintentar" onClick={reload}>
          Reintentar
        </Button>
      </div>
    );

  if (state.kind === "missing")
    return (
      <p data-testid="cita-sin-calculo" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
        Primero marca dónde es la visita.{" "}
        <ChangeLocation href={locationHref} onClick={onChangeLocation} className="font-semibold text-azul underline">
          Ir a la ubicación
        </ChangeLocation>
      </p>
    );

  const { quote, status } = state;

  if (status === "OutOfZone")
    return (
      <section data-testid="cita-fuera-de-zona" className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-5">
        <h1 className="font-titulo text-2xl font-bold text-azul-oscuro">Elige fecha y hora</h1>
        <p className="text-gris">Tu ubicación queda fuera de la zona de visitas. Cambia la ubicación para ver las horas, o coordina por WhatsApp.</p>
        <ChangeLocation href={locationHref} onClick={onChangeLocation} className="font-semibold text-azul underline">
          Cambiar la ubicación
        </ChangeLocation>
      </section>
    );

  if (status === "Unavailable") {
    const limited = quote.reason === "LimitReached" && typeof quote.limit === "number";
    return (
      <section data-testid="cita-sin-medir" className="flex flex-col gap-6">
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Elige fecha y hora</h1>
        {limited ? (
          <div data-testid="cita-limite" role="status" className="rounded-lg border border-l-[6px] border-azul bg-azul-claro p-4">
            <h2 className="text-lg font-semibold text-azul-oscuro">Ya calculamos {quote.limit} direcciones</h2>
            <p className="mt-1 text-azul-oscuro">Para cuidar el servicio, no podemos calcular otra ahora. El técnico coordinará contigo la visita, sin cita ni cobro por ahora.</p>
            <p data-testid="cita-limite-conteo" className="mt-3 inline-block rounded-full border border-azul bg-white px-4 py-1.5 text-sm font-semibold text-azul">
              {quote.limit} de {quote.limit} direcciones calculadas
            </p>
          </div>
        ) : (
          <div data-testid="cita-no-disponible" role="status" className="rounded-lg border border-ocre bg-[#FFF6E5] p-4">
            <h2 className="text-lg font-semibold text-azul-oscuro">No pudimos calcular la distancia</h2>
            <p className="mt-1 text-azul-oscuro">No podemos ofrecerte horas ahora. Puedes continuar: el técnico coordinará contigo la visita.</p>
          </div>
        )}
        {extra}
        <Button testId="cita-continuar" loading={continueBusy} disabled={continueDisabled} onClick={() => onContinue({ hold: null, quote })}>
          {continueLabel}
        </Button>
      </section>
    );
  }

  const dates = days.map((d) => d.date);
  const hasHours = firstWithHours(days) !== null;
  const lead = days.length > 0 ? mondayFirst(parseIsoDate(days[0].date).weekday) : 0;
  const trail = days.length > 0 ? (7 - ((lead + days.length) % 7)) % 7 : 0;
  // 028.5: el día del chat se marca; si ya no tiene horas, se avisa.
  const chatDay = preferredDate ? days.find((d) => d.date === preferredDate) : undefined;
  const chatDayLost = Boolean(preferredDate) && !chatDay?.slots.length;
  const today = selected ? days.find((d) => d.date === selected) : null;
  // Cada hora trae su fin: la duración de la instalación es la misma en todas.
  const firstSlot = days.flatMap((d) => d.slots)[0];
  const duration = kind === "equipment" && firstSlot ? toMinutes(firstSlot.end) - toMinutes(firstSlot.start) : null;

  return (
    <div className="flex flex-col gap-6">
      {chatDayLost ? (
        <div data-testid="cita-dia-chat-sin-horas" role="alert" className="rounded-lg border border-ocre bg-[#FFF6E5] p-4">
          <p className="font-semibold text-azul-oscuro">El día que elegiste en el chat ya no tiene horas</p>
          <p className="text-azul-oscuro">Elige otro de los días disponibles.</p>
        </div>
      ) : null}
      <div>
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Elige fecha y hora</h1>
        <p className="mt-2 text-gris">Puedes agendar dentro de los próximos 14 días.</p>
        {duration ? (
          <p data-testid="cita-duracion" className="mt-2 font-semibold text-azul-oscuro">
            La instalación toma {durationText(duration)}.
          </p>
        ) : null}
      </div>

      <div data-testid="cita-resumen-visita" role="status" className="flex items-center justify-between gap-3 rounded-lg border border-borde-campo bg-azul-claro px-3.5 py-3">
        <div className="min-w-0 break-words">
          {city ? <p className="text-sm text-gris">Visita en {city}</p> : null}
          <p className="font-semibold text-verde">Estás a {quote.distanceKm.toFixed(1)} km · Llegamos a tu zona</p>
        </div>
        <ChangeLocation href={locationHref} onClick={onChangeLocation} className="whitespace-nowrap py-2.5 pl-1.5 font-semibold text-azul underline">
          Cambiar
        </ChangeLocation>
      </div>

      {!hasHours ? (
        <p data-testid="cita-sin-horas" role="status" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
          Por ahora no hay horas disponibles en los próximos 14 días.
        </p>
      ) : (
        <>
          <section data-testid="cita-calendario" aria-label="Fechas">
            <h2 data-testid="cita-mes" className="mb-2 font-semibold text-azul-oscuro">
              {monthsLabel(dates)}
            </h2>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {WEEK.map((name) => (
                <span key={name} className="py-1 text-sm text-gris">
                  {name}
                </span>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                <Outside key={`b${i}`} date={addDays(days[0].date, i - lead)} />
              ))}
              {days.map((d) => (
                <button
                  key={d.date}
                  type="button"
                  data-testid={`cita-dia-${d.date}`}
                  aria-pressed={d.date === selected}
                  aria-label={dayName(d.date)}
                  data-chat-day={d.date === preferredDate ? "true" : undefined}
                  disabled={d.slots.length === 0}
                  onClick={() => setSelected(d.date)}
                  className="min-h-12 rounded-md border border-borde bg-white font-semibold text-azul-oscuro aria-pressed:border-azul aria-pressed:bg-azul aria-pressed:text-white disabled:border-transparent disabled:bg-transparent disabled:font-normal disabled:text-gris disabled:line-through focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul data-[chat-day=true]:border-2 data-[chat-day=true]:border-dashed data-[chat-day=true]:border-ocre"
                >
                  {parseIsoDate(d.date).day}
                </button>
              ))}
              {Array.from({ length: trail }, (_, i) => (
                <Outside key={`a${i}`} date={addDays(days[days.length - 1].date, i + 1)} />
              ))}
            </div>
          </section>

          {preferredDate && chatDay ? (
            <p data-testid="cita-leyenda-dia-chat" className="-mt-4 text-gris">
              <span aria-hidden="true" className="mr-2 inline-block size-3.5 rounded-sm border-2 border-dashed border-ocre align-middle" />
              Día que elegiste en el chat
            </p>
          ) : null}

          {today ? (
            <section>
              <h2 data-testid="cita-horas-titulo" className="mb-3 font-semibold text-azul-oscuro">
                Horas para el {dayName(today.date)}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {today.slots.map((s) => (
                  <button
                    key={s.start}
                    type="button"
                    data-testid={`cita-hora-${s.start}`}
                    aria-pressed={held?.date === today.date && held.start === s.start}
                    disabled={busy}
                    onClick={() => void choose(today.date, s.start)}
                    className="min-h-[52px] rounded-md border border-borde-campo bg-white px-3 font-semibold text-azul-oscuro aria-pressed:border-2 aria-pressed:border-azul aria-pressed:bg-azul-claro aria-pressed:text-azul disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
                  >
                    {timeLabel(s.start)}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <section>
              <h2 className="mb-3 font-semibold text-azul-oscuro">Horas disponibles</h2>
              <p data-testid="cita-elige-dia" className="rounded-lg border border-dashed border-borde-campo p-4 text-gris">Elige un día para ver las horas.</p>
            </section>
          )}

          {error ? <ErrorMessage testId="cita-error">{error}</ErrorMessage> : null}
          <p className="text-gris">Apartamos la hora por 10 minutos mientras terminas.</p>
        </>
      )}

      {kind === "equipment" ? null : (
      <section data-testid="cita-cobro" className="rounded-xl border border-borde bg-white p-5">
          <>
            <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Cobro de la visita</h2>
            <dl className="mt-3 flex flex-col gap-2 text-gris">
              <div data-testid="cita-cobro-base" className="flex justify-between">
                <dt>Evaluación</dt>
                <dd>{pesos(quote.baseFee)}</dd>
              </div>
              <div data-testid="cita-cobro-distancia" className="flex justify-between">
                <dt>Distancia, {quote.distanceKm.toFixed(1)} km</dt>
                <dd>{pesos(quote.distanceFee)}</dd>
              </div>
              <div data-testid="cita-cobro-total" className="mt-1 flex justify-between border-t border-borde pt-3 text-xl font-bold text-azul-oscuro">
                <dt>Total</dt>
                <dd>{pesos(quote.total)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-gris">Puedes pagar después de recibir la visita. Si decides proceder con la reparación luego de una cotización, te descontamos este monto completo.</p>
          </>
      </section>
      )}

      <p data-testid="cita-pendiente" className="font-semibold text-ocre">
        La cita queda pendiente hasta que la aprobemos.
      </p>

      {extra}

      {hasHours ? (
        <Button testId="cita-continuar" disabled={!held || continueDisabled} loading={continueBusy} onClick={() => onContinue({ hold: held, quote })}>
          {continueLabel}
        </Button>
      ) : null}
    </div>
  );
}

/** Un día fuera de los 14: se ve tachado, como en el diseño, pero no se puede elegir. */
function Outside({ date }: { date: string }) {
  return (
    <span aria-hidden="true" className="flex min-h-12 items-center justify-center text-gris line-through">
      {parseIsoDate(date).day}
    </span>
  );
}

/** «Cambiar la ubicación»: un enlace al paso de la ubicación o, si vive en la misma pantalla, un botón. */
function ChangeLocation({ href, onClick, className, children }: { href: string; onClick?: () => void; className: string; children: ReactNode }) {
  if (onClick)
    return (
      <button type="button" data-testid="cita-cambiar-ubicacion" onClick={onClick} className={className}>
        {children}
      </button>
    );
  return (
    <Link data-testid="cita-cambiar-ubicacion" href={href} className={className}>
      {children}
    </Link>
  );
}
