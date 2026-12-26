"use client";

import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import type { PickupHoursState } from "@/lib/pickup/usePickupHours";
import { dayLabel, timeLabel } from "@/lib/availability/blocks";

const choice = "min-h-[46px] rounded-md border px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul";
const on = "border-2 border-azul bg-azul-claro font-semibold text-azul";
const off = "border-borde-campo bg-white text-azul-oscuro";

/**
 * Día y hora de recogida (diseño recogida): los días con cupo del punto y las horas del día elegido. La usan la pantalla del cliente
 * y el vendedor al cambiar la hora (TIE-07). `prefix` pone los data-testid: «prefijo-dia-2026-03-11», «prefijo-hora-10:00».
 */
export function PickupHoursPicker({
  prefix, state, date, start, onDate, onStart, onReload, chatDate,
}: {
  prefix: string;
  state: PickupHoursState;
  date: string;
  start: string;
  onDate: (date: string) => void;
  onStart: (start: string) => void;
  onReload: () => void;
  /** 028.5: el día que el cliente eligió en el chat; se marca con su leyenda. */
  chatDate?: string | null;
}) {
  if (state.kind === "idle") return null;

  if (state.kind === "loading")
    return (
      <p data-testid={`${prefix}-horas-cargando`} role="status" className="text-gris">
        Buscando horas disponibles…
      </p>
    );

  if (state.kind === "error")
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorMessage testId={`${prefix}-horas-error`}>{state.message}</ErrorMessage>
        <Button testId={`${prefix}-horas-reintentar`} onClick={onReload}>
          Reintentar
        </Button>
      </div>
    );

  if (state.days.length === 0)
    return (
      <p data-testid={`${prefix}-sin-horas`} role="status" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
        Este punto no tiene horas disponibles en los próximos 14 días.
      </p>
    );

  const slots = state.days.find((d) => d.date === date)?.slots ?? [];
  return (
    <>
      <section>
        <h2 className="mb-2 font-semibold text-azul-oscuro">Día</h2>
        <div className="grid grid-cols-4 gap-2">
          {state.days.map((d) => (
            <button key={d.date} type="button" data-testid={`${prefix}-dia-${d.date}`} aria-pressed={d.date === date} data-chat-day={d.date === chatDate ? "true" : undefined} onClick={() => onDate(d.date)} className={`${choice} ${d.date === date ? on : off} data-[chat-day=true]:border-2 data-[chat-day=true]:border-dashed data-[chat-day=true]:border-ocre`}>
              {dayLabel(d.date)}
            </button>
          ))}
        </div>
        {chatDate && state.days.some((d) => d.date === chatDate) ? (
          <p data-testid={`${prefix}-leyenda-dia-chat`} className="mt-2 text-gris">
            <span aria-hidden="true" className="mr-2 inline-block size-3.5 rounded-sm border-2 border-dashed border-ocre align-middle" />
            Día que elegiste en el chat
          </p>
        ) : null}
      </section>
      {date && slots.length > 0 ? (
        <section>
          <h2 className="mb-2 font-semibold text-azul-oscuro">Hora</h2>
          <div className="grid grid-cols-2 gap-2">
            {slots.map((s) => (
              <button key={s.start} type="button" data-testid={`${prefix}-hora-${s.start}`} aria-pressed={s.start === start} onClick={() => onStart(s.start)} className={`${choice} ${s.start === start ? on : off}`}>
                {timeLabel(s.start)}
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
