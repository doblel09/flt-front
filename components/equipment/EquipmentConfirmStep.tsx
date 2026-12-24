"use client";

import Link from "next/link";
import { useState } from "react";
import { ContactFields, PaymentChoice, SummaryRow, TermsAccept } from "@/components/repair/ConfirmParts";
import { ContactNote, OrderLinkBox } from "@/components/repair/OrderLinkBox";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, createEquipmentOrder } from "@/lib/api/client";
import type { CreateEquipmentOrderRequest, OrderCreatedDto, StockShortageDto } from "@/lib/api/types";
import { timeLabel } from "@/lib/availability/blocks";
import { cartSignature, clearCart, useCart } from "@/lib/cart/cart";
import { equipmentSubtotal, lineProblem, useCartProducts } from "@/lib/cart/useCartProducts";
import { appointmentText } from "@/lib/repair/appointmentText";
import { useRepairDraft } from "@/lib/repair/draft";
import { contactErrors } from "@/lib/repair/validation";
import type { ContactErrors } from "@/lib/repair/validation";
import { pesos } from "@/lib/visits/money";

const GENERIC = "No pudimos enviar tu pedido. Intenta de nuevo; lo que escribiste sigue aquí.";

/** A qué paso lleva cada campo que el servidor puede señalar. */
const FIELD_STEP: Record<string, { label: string; href: string }> = {
  items: { label: "el carrito", href: "/carrito" },
  address: { label: "la dirección", href: "/comprar/ubicacion" },
  city: { label: "la ciudad", href: "/comprar/ubicacion" },
  location: { label: "el punto en el mapa", href: "/comprar/ubicacion" },
  holdId: { label: "la hora de la instalación", href: "/comprar/cita" },
};

type Failure = { message: string; fix?: { label: string; href: string }; shortages?: StockShortageDto[] };

const shortageText = (s: StockShortageDto) => (s.available === 0 ? `${s.name}: ya no quedan` : `${s.name}: quedan ${s.available}`);

/**
 * Último paso de la compra de equipos (021, diseño reparar-4-confirmar): los equipos con el precio de ahora, la cita y el total
 * (solo los equipos: sin tarifa base ni por distancia, EQU-06). El servidor vuelve a calcular todo. Si algo falla, lo escrito y el carrito se conservan.
 */
export function EquipmentConfirmStep() {
  const { draft, update, clear, ready } = useRepairDraft();
  const lines = useCart("equipment");
  const { entries, reload } = useCartProducts(lines);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [sending, setSending] = useState(false);
  const [created, setCreated] = useState<{ order: OrderCreatedDto; phone: string; email: string | null } | null>(null);

  if (!ready) return null;

  if (created) {
    const { order, phone, email } = created;
    return (
      <section data-testid="confirmar-listo" className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-6">
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Recibimos tu pedido</h1>
        <p data-testid="confirmar-orden" className="text-xl font-bold text-azul-oscuro">
          Orden {order.number}
        </p>
        <p className="text-gris">{order.appointment ? "Tu cita de instalación está pendiente. Te escribiremos cuando la aprobemos." : "Tu pedido está pendiente. Te escribiremos para coordinar la instalación."}</p>
        <ContactNote prefix="confirmar" email={email} phone={phone} />
        {order.total !== null ? (
          <p data-testid="confirmar-listo-total" className="text-gris">
            Total del pedido: <strong>{pesos(order.total)}</strong>. Después de aprobarlo acordamos contigo un pago inicial.
          </p>
        ) : null}
        <OrderLinkBox prefix="confirmar" trackingCode={order.trackingCode} />
        <Link data-testid="confirmar-listo-ver-orden" href={`/mi-orden/${order.trackingCode}`} className="flex min-h-12 items-center justify-center rounded-md border border-azul bg-white font-semibold text-azul">
          Ver mi orden
        </Link>
      </section>
    );
  }

  if (lines.length === 0)
    return (
      <section data-testid="confirmar-carrito-vacio" className="flex flex-col items-start gap-3 rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
        <p>Tu carrito está vacío.</p>
        <Link data-testid="confirmar-catalogo" href="/equipos" className="font-semibold text-azul underline">
          Ver los equipos
        </Link>
      </section>
    );

  const { location, appointment } = draft;
  if (!location || !appointment)
    return (
      <p data-testid="confirmar-incompleto" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
        Primero completa los pasos anteriores. <Link data-testid="confirmar-incompleto-enlace" href="/carrito" className="font-semibold text-azul underline">Ir al carrito</Link>
      </p>
    );

  const hold = appointment.hold;
  const staleHour = hold !== null && draft.cartSignature !== cartSignature(lines);
  const loading = entries.some((e) => e.state.kind === "loading");
  const failedRead = entries.find((e) => e.state.kind === "error");
  const blocked = entries.some((e) => e.state.kind !== "ok" || lineProblem(e) !== null);
  const equipment = equipmentSubtotal(entries);
  // El servidor guarda el total solo si pudo medir la distancia (cobertura); si no, la orden queda sin total y se coordina.
  const total = appointment.quote.status === "Covered" ? equipment : null;

  const submit = async () => {
    const found = contactErrors(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;

    const body: CreateEquipmentOrderRequest = {
      address: location.address,
      city: location.city,
      reference: location.references || null,
      latitude: location.latitude,
      longitude: location.longitude,
      holdId: hold?.id ?? null,
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      ...(draft.email.trim() ? { email: draft.email.trim() } : {}),
      paymentMethod: draft.paymentMethod,
      acceptedTerms: draft.acceptedTerms,
      items: lines.map((l) => ({ productId: l.id, quantity: l.quantity })),
    };

    setSending(true);
    try {
      const order = await createEquipmentOrder(body);
      clearCart();
      clear();
      setCreated({ order, phone: draft.phone, email: draft.email.trim() || null });
    } catch (e) {
      setFailure(describe(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Revisa y envía</h1>

      <ContactFields draft={draft} update={update} errors={errors} setErrors={setErrors} />

      <section data-testid="confirmar-resumen" className="rounded-xl border border-borde bg-white p-5">
        <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Tu pedido</h2>
        {loading ? (
          <p data-testid="confirmar-cargando" role="status" className="mt-3 text-gris">
            Revisando tu carrito…
          </p>
        ) : failedRead && failedRead.state.kind === "error" ? (
          <div className="mt-3 flex flex-col items-start gap-3">
            <ErrorMessage testId="confirmar-error-carrito">{failedRead.state.message}</ErrorMessage>
            <Button testId="confirmar-reintentar" onClick={reload}>
              Reintentar
            </Button>
          </div>
        ) : (
          <ul className="mt-3 flex flex-col">
            {entries.map((e) => (
              <li key={e.line.id} data-testid={`confirmar-linea-${e.line.id}`} className="border-t border-borde py-3 first:border-t-0">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 break-words text-lg text-azul-oscuro">{e.state.kind === "ok" ? e.state.product.name : "Equipo no disponible"}</span>
                  {e.state.kind === "ok" ? <span className="font-semibold">{pesos(e.state.product.price * e.line.quantity)}</span> : null}
                </div>
                {e.state.kind === "ok" ? (
                  <p className="text-gris">
                    {e.line.quantity} × {pesos(e.state.product.price)} · instalación incluida
                  </p>
                ) : null}
                {lineProblem(e) ? (
                  <p data-testid={`confirmar-linea-aviso-${e.line.id}`} role="alert" className="font-semibold text-rojo">
                    {lineProblem(e)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {blocked && !loading && !failedRead ? (
          <Link data-testid="confirmar-corregir-carrito" href="/carrito" className="font-semibold text-azul underline">
            Cambiar el carrito
          </Link>
        ) : null}

        <dl className="mt-3 flex flex-col">
          <SummaryRow testId="equipos" label="Equipos" value={pesos(equipment)} href="/carrito" />
          <SummaryRow testId="direccion" label="Dirección" value={`${location.address}, ${location.city}`} href="/comprar/ubicacion" />
          <SummaryRow
            testId="cita"
            label="Cita de instalación"
            value={hold ? `${appointmentText(hold.date, hold.start)} a ${timeLabel(hold.end)}` : "Te escribiremos para coordinar la instalación"}
            href="/comprar/cita"
          />
        </dl>

        <div data-testid="confirmar-total" className="mt-3 flex items-baseline justify-between border-t border-borde pt-4">
          <span className="font-titulo text-xl font-bold text-azul-oscuro">Total</span>
          <span className="text-xl font-bold text-azul-oscuro">{total === null ? "Lo confirmamos contigo" : pesos(total)}</span>
        </div>
      </section>

      {staleHour ? (
        <p data-testid="confirmar-hora-vencida" role="alert" className="rounded-lg border border-rojo bg-white px-4 py-3 text-rojo">
          Cambiaste el carrito y la instalación dura otro tiempo. <Link data-testid="confirmar-hora-vencida-enlace" href="/comprar/cita" className="font-semibold underline">Elige de nuevo la hora</Link>
        </p>
      ) : null}

      <PaymentChoice legend="Forma de pago" value={draft.paymentMethod} onChange={(paymentMethod) => update({ paymentMethod })} />
      <p className="-mt-3 text-gris">Después de aprobar el pedido acordamos contigo un pago inicial. El resto se paga contra entrega.</p>

      <TermsAccept checked={draft.acceptedTerms} error={errors.acceptedTerms} onChange={(acceptedTerms) => { update({ acceptedTerms }); setErrors((c) => ({ ...c, acceptedTerms: undefined })); }} />

      {failure ? (
        <div className="flex flex-col items-start gap-2">
          <ErrorMessage testId="confirmar-error">{failure.message}</ErrorMessage>
          {failure.shortages ? (
            <ul data-testid="confirmar-existencia" className="list-disc pl-6">
              {failure.shortages.map((s) => (
                <li key={s.productId} data-testid={`confirmar-existencia-${s.productId}`}>
                  {shortageText(s)}
                </li>
              ))}
            </ul>
          ) : null}
          {failure.fix ? (
            <Link data-testid="confirmar-corregir" href={failure.fix.href} className="font-semibold text-azul underline">
              Cambiar {failure.fix.label}
            </Link>
          ) : null}
        </div>
      ) : null}

      <Button testId="confirmar-enviar" loading={sending} disabled={loading || blocked || staleHour} onClick={() => void submit()}>
        Enviar pedido
      </Button>
    </div>
  );
}

function describe(e: unknown): Failure {
  if (!(e instanceof ApiError)) return { message: GENERIC };
  if (e.code === "EXISTENCIA_INSUFICIENTE") {
    const shortages = (e.data as { lines?: StockShortageDto[] } | undefined)?.lines ?? [];
    return { message: "No hay existencia suficiente. Baja las unidades o quita el equipo.", shortages, fix: { label: "el carrito", href: "/carrito" } };
  }
  if (e.code === "PRODUCTO_SIN_INSTALACION") return { message: e.message, fix: { label: "el carrito", href: "/carrito" } };
  if (e.code === "HORA_NO_DISPONIBLE" || e.code === "APARTADO_NO_ENCONTRADO")
    return { message: "Esa hora ya no está disponible. Elige otra; lo demás que escribiste se conserva.", fix: { label: "la hora de la instalación", href: "/comprar/cita" } };
  if (e.code === "FUERA_DE_COBERTURA") return { message: e.message, fix: { label: "la ubicación", href: "/comprar/ubicacion" } };
  if (e.code === "SOLICITUD_INVALIDA") {
    const fields = ((e.data as { fields?: string[] } | undefined)?.fields ?? []).filter((f) => FIELD_STEP[f]);
    const first = fields[0] ? FIELD_STEP[fields[0]] : undefined;
    return { message: first ? `Revisa ${first.label}: ${e.message}` : e.message, fix: first };
  }
  return { message: e.message || GENERIC };
}
