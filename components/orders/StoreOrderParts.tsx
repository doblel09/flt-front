"use client";

import { useEffect, useState } from "react";
import { PickupHoursPicker } from "@/components/pickup/PickupHoursPicker";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, cancelStoreOrder, changeStorePickup, getPickupPoints } from "@/lib/api/client";
import type { OrderDetailDto, PickupPointDto } from "@/lib/api/types";
import { timeLabel } from "@/lib/availability/blocks";
import { usePickupHours } from "@/lib/pickup/usePickupHours";
import { appointmentText } from "@/lib/repair/appointmentText";
import { momentText } from "@/lib/tracking/moment";
import { Card, Row } from "./parts";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";

/**
 * Recogida de una orden de tienda en el panel (025, TIE-07): el punto, la hora y cuándo se libera. Mientras está pendiente, el vendedor
 * puede cambiar la hora (del mismo punto o de otro): se aparta la nueva, se libera la vieja y el plazo de 48 horas empieza otra vez.
 */
export function StorePickupCard({ order, onUpdated }: { order: OrderDetailDto; onUpdated: (order: OrderDetailDto) => void }) {
  const pickup = order.pickup;
  const [changing, setChanging] = useState(false);
  const [points, setPoints] = useState<PickupPointDto[] | null>(null);
  const [pointId, setPointId] = useState(pickup?.pointId ?? "");
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { state, reload } = usePickupHours(changing ? pointId || null : null);

  useEffect(() => {
    if (!changing || points) return;
    let cancelled = false;
    getPickupPoints().then(
      (found) => {
        if (!cancelled) setPoints(found.filter((p) => p.isActive || p.id === pickup?.pointId));
      },
      (e: unknown) => {
        if (!cancelled) setError(e instanceof ApiError ? e.message : GENERIC);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [changing, points, pickup?.pointId]);

  if (!pickup) return null;
  const pending = order.status === "Pending";
  const days = state.kind === "ready" ? state.days : [];
  const day = days.some((d) => d.date === date) ? date : (days[0]?.date ?? "");
  const hour = days.find((d) => d.date === day)?.slots.some((s) => s.start === start) ? start : "";

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onUpdated(await changeStorePickup(order.id, pointId, day, hour));
      setChanging(false);
      setDate("");
      setStart("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
      // Esa hora ya se ocupó: se piden las que quedan.
      if (e instanceof ApiError && e.code === "HORA_NO_DISPONIBLE") {
        setStart("");
        reload();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Recogida">
      <Row testId="detalle-recogida-punto" label="Punto" value={pickup.pointName} />
      <Row testId="detalle-recogida-direccion" label="Dirección" value={pickup.pointAddress} />
      <Row testId="detalle-recogida-hora" label="Hora" value={`${appointmentText(pickup.date, pickup.start)} a ${timeLabel(pickup.end)}`} />
      {pending ? <Row testId="detalle-recogida-liberacion" label="Se libera si no la recogen" value={momentText(pickup.releaseAt)} /> : null}

      {pending && !changing ? (
        <Button testId="detalle-recogida-cambiar" variant="outline" className="mt-3 self-start" onClick={() => { setChanging(true); setPointId(pickup.pointId); setError(null); }}>
          Cambiar la hora de recogida
        </Button>
      ) : null}

      {pending && changing ? (
        <div className="mt-4 flex flex-col gap-4">
          {points && points.length > 1 ? (
            <label className="flex flex-col gap-1.5 font-semibold text-azul-oscuro">
              Punto de recogida
              <select data-testid="detalle-recogida-punto-elegir" value={pointId} onChange={(e) => { setPointId(e.target.value); setDate(""); setStart(""); }} className="h-12 rounded-md border border-borde-campo bg-white px-3 font-normal">
                {points.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <PickupHoursPicker prefix="detalle-recogida" state={state} date={day} start={hour} onDate={(d) => { setDate(d); setStart(""); }} onStart={setStart} onReload={reload} />
          {error ? <ErrorMessage testId="detalle-recogida-error">{error}</ErrorMessage> : null}
          <div className="flex flex-wrap gap-3">
            <Button testId="detalle-recogida-guardar" loading={busy} disabled={!day || !hour} onClick={() => void save()}>
              Guardar la nueva hora
            </Button>
            <Button testId="detalle-recogida-volver" variant="outline" disabled={busy} onClick={() => { setChanging(false); setError(null); }}>
              Volver
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/** Cancelar una orden de tienda pendiente (TIE-07): motivo opcional y confirmación; la existencia vuelve y la hora queda libre. */
export function StoreCancelCard({ order, onUpdated }: { order: OrderDetailDto; onUpdated: (order: OrderDetailDto) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (order.status !== "Pending") return null;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      onUpdated(await cancelStoreOrder(order.id, reason.trim() || undefined));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Cancelar la orden">
      {!open ? (
        <>
          <p className="text-gris">Si el cliente no la va a recoger, cancélala: los productos vuelven a la tienda y la hora queda libre.</p>
          <Button testId="detalle-cancelar" variant="outline" className="mt-3 self-start" onClick={() => setOpen(true)}>
            Cancelar orden
          </Button>
        </>
      ) : (
        <div role="alertdialog" aria-label="Confirmar la cancelación" className="flex flex-col gap-3">
          <p className="font-semibold text-azul-oscuro">¿Seguro que quieres cancelar esta orden? No se puede deshacer.</p>
          <Field testId="detalle-cancelar-motivo" label="Motivo (opcional)" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
          {error ? <ErrorMessage testId="detalle-cancelar-error">{error}</ErrorMessage> : null}
          <div className="flex flex-wrap gap-3">
            <Button testId="detalle-cancelar-confirmar" loading={busy} onClick={() => void send()}>
              Sí, cancelar la orden
            </Button>
            <Button testId="detalle-cancelar-volver" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
              No, mantenerla
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
