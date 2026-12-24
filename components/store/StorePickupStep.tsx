"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PickupHoursPicker } from "@/components/pickup/PickupHoursPicker";
import { ContactFields, PaymentChoice, TermsAccept } from "@/components/repair/ConfirmParts";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, createStoreOrder, getPublicPickupPoints, getTransferAccounts } from "@/lib/api/client";
import type { PublicPickupPointDto, StockShortageDto } from "@/lib/api/types";
import { clearElectronicsCart, useCart } from "@/lib/cart/cart";
import { equipmentSubtotal, lineProblem, useCartProducts } from "@/lib/cart/useCartProducts";
import { WhatsAppIcon } from "@/components/site/WhatsAppButton";
import { pickupMapLink } from "@/lib/pickup/mapLink";
import { useBusiness } from "@/lib/site/business";
import { otherPickupPointMessage, whatsAppTextLink } from "@/lib/site/whatsapp";
import { usePickupHours } from "@/lib/pickup/usePickupHours";
import { useRepairDraft } from "@/lib/repair/draft";
import { contactErrors } from "@/lib/repair/validation";
import type { ContactErrors } from "@/lib/repair/validation";
import { saveStoreResult } from "@/lib/store/result";
import { pesos } from "@/lib/visits/money";

const GENERIC = "No pudimos enviar tu orden. Intenta de nuevo; lo que escribiste sigue aquí.";

type Points = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; points: PublicPickupPointDto[] };
type Failure = { message: string; shortages?: StockShortageDto[]; cart?: boolean };

/** TIE-05: «agotado» si no queda ninguna, «quedan N» si queda menos de lo pedido. */
const shortageText = (s: StockShortageDto) => (s.available === 0 ? `${s.name}: agotado` : `${s.name}: quedan ${s.available}`);

/**
 * Recoge tu orden (025, diseño recogida): punto, día y hora con cupo, nombre, celular con WhatsApp, correo opcional, forma de pago y términos, todo en una pantalla.
 * El servidor vuelve a calcular precios, existencia y cupo. Si algo falla, lo escrito y el carrito se conservan.
 */
export function StorePickupStep() {
  const router = useRouter();
  const { draft, update, clear, ready } = useRepairDraft();
  const { state: business } = useBusiness();
  const lines = useCart("electronics");
  const { entries, reload: reloadCart } = useCartProducts(lines);
  const [points, setPoints] = useState<Points>({ kind: "loading" });
  const [pointsAttempt, setPointsAttempt] = useState(0);
  const [hasAccounts, setHasAccounts] = useState(false);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [pickupError, setPickupError] = useState<string | undefined>();
  const [failure, setFailure] = useState<Failure | null>(null);
  const [sending, setSending] = useState(false);
  // Ya enviada: el borrador se borró y no debe volver a proponerse un punto.
  const [sent, setSent] = useState(false);

  const pointId = draft.pickup?.pointId ?? null;
  const { state: hours, reload: reloadHours } = usePickupHours(pointId);

  useEffect(() => {
    let cancelled = false;
    getPublicPickupPoints().then(
      (found) => {
        if (!cancelled) setPoints({ kind: "ready", points: found });
      },
      (e: unknown) => {
        if (!cancelled) setPoints({ kind: "error", message: e instanceof ApiError ? e.message : "No pudimos cargar los puntos de recogida. Intenta de nuevo." });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pointsAttempt]);

  // La transferencia solo se ofrece si hay cuentas activas (TIE-02).
  useEffect(() => {
    let cancelled = false;
    getTransferAccounts().then(
      (found) => {
        if (!cancelled) setHasAccounts(found.accounts.length > 0);
      },
      () => {
        if (!cancelled) setHasAccounts(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Sin punto elegido (o con uno que ya no existe) se propone el primero, como en el diseño.
  useEffect(() => {
    if (!ready || sent || points.kind !== "ready" || points.points.length === 0) return;
    if (!draft.pickup || !points.points.some((p) => p.id === draft.pickup?.pointId)) update({ pickup: { pointId: points.points[0].id, date: "", start: "" } });
  }, [ready, sent, points, draft.pickup, update]);

  if (!ready) return null;

  if (lines.length === 0)
    return (
      <section data-testid="recogida-carrito-vacio" className="flex flex-col items-start gap-3 rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
        <p>No tienes electrónicos en el carrito.</p>
        <Link data-testid="recogida-catalogo" href="/electronicos" className="font-semibold text-azul underline">
          Ver los electrónicos
        </Link>
      </section>
    );

  const loadingCart = entries.some((e) => e.state.kind === "loading");
  const failedRead = entries.find((e) => e.state.kind === "error");
  const blocked = entries.some((e) => e.state.kind !== "ok" || lineProblem(e) !== null);
  const total = equipmentSubtotal(entries);

  // El día y la hora se leen contra las horas vigentes: lo guardado que ya no existe no cuenta.
  const days = hours.kind === "ready" ? hours.days : [];
  const date = days.some((d) => d.date === draft.pickup?.date) ? (draft.pickup?.date ?? "") : (days[0]?.date ?? "");
  const start = days.find((d) => d.date === date)?.slots.some((s) => s.start === draft.pickup?.start) ? (draft.pickup?.start ?? "") : "";
  const method = hasAccounts ? draft.paymentMethod : "Cash";
  // TIE-09: sin WhatsApp del negocio no hay enlace ni bloque. El mensaje lleva los equipos del carrito, sin precios.
  const otherPointLink = business.kind === "ok"
    ? whatsAppTextLink(
        business.business.whatsApp,
        otherPickupPointMessage(entries.flatMap((e) => (e.state.kind === "ok" ? [{ name: e.state.product.name, quantity: e.line.quantity }] : []))),
      )
    : null;

  const choosePoint = (id: string) => {
    setPickupError(undefined);
    update({ pickup: { pointId: id, date: "", start: "" } });
  };

  const submit = async () => {
    const found = contactErrors(draft);
    setErrors(found);
    setFailure(null);
    const missing = !pointId || !date || !start;
    setPickupError(missing ? "Elige el punto, el día y la hora de recogida." : undefined);
    if (missing || Object.keys(found).length > 0 || !pointId) return;

    setSending(true);
    try {
      const order = await createStoreOrder({
        pickupPointId: pointId,
        date,
        start,
        name: draft.name.trim(),
        phone: draft.phone.trim(),
        ...(draft.email.trim() ? { email: draft.email.trim() } : {}),
        paymentMethod: method,
        acceptedTerms: draft.acceptedTerms,
        items: lines.map((l) => ({ productId: l.id, quantity: l.quantity })),
      });
      saveStoreResult(order, { phone: draft.phone, email: draft.email.trim() || null });
      setSent(true);
      clearElectronicsCart();
      clear();
      router.push("/comprar-electronicos/confirmar");
    } catch (e) {
      setFailure(describe(e));
      if (e instanceof ApiError && (e.code === "HORA_NO_DISPONIBLE" || e.code === "PUNTO_NO_ENCONTRADO")) {
        // Esa hora ya no sirve: se vuelve a elegir sin perder lo demás.
        update({ pickup: pointId ? { pointId, date: "", start: "" } : null });
        if (e.code === "PUNTO_NO_ENCONTRADO") setPointsAttempt((n) => n + 1);
        else reloadHours();
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Recoge tu orden</h1>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold text-azul-oscuro">Punto de recogida</legend>
        {points.kind === "loading" ? (
          <p data-testid="recogida-puntos-cargando" role="status" className="text-gris">
            Buscando puntos de recogida…
          </p>
        ) : points.kind === "error" ? (
          <div className="flex flex-col items-start gap-3">
            <ErrorMessage testId="recogida-puntos-error">{points.message}</ErrorMessage>
            <Button testId="recogida-puntos-reintentar" onClick={() => { setPoints({ kind: "loading" }); setPointsAttempt((n) => n + 1); }}>
              Reintentar
            </Button>
          </div>
        ) : points.points.length === 0 ? (
          <p data-testid="recogida-sin-puntos" role="status" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
            Por ahora no hay puntos de recogida con horas disponibles. Vuelve más tarde.
          </p>
        ) : (
          points.points.map((p) => {
            const mapLink = pickupMapLink(p.latitude, p.longitude);
            return (
            <div key={p.id} data-testid={`recogida-punto-tarjeta-${p.id}`} className={`flex flex-col rounded-lg border bg-white px-4 py-2 ${pointId === p.id ? "border-2 border-azul" : "border-borde-campo"}`}>
              <label data-testid={`recogida-punto-${p.id}`} className="flex min-h-[60px] cursor-pointer items-center gap-3">
                <input type="radio" name="recogida-punto" checked={pointId === p.id} onChange={() => choosePoint(p.id)} className="size-[18px] radio-flt" />
                <span className="min-w-0">
                  <strong className="block break-words font-semibold">{p.name}</strong>
                  <span className="block break-words text-[15px] text-gris">{p.address}</span>
                </span>
              </label>
              {mapLink ? (
                <a
                  data-testid={`recogida-punto-mapa-${p.id}`}
                  href={mapLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mb-1.5 ml-[30px] inline-flex min-h-11 items-center gap-2 self-start rounded-md border border-azul bg-white px-4 font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
                >
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                  Ver en el mapa
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
                  </svg>
                  <span className="sr-only"> (se abre en otra pestaña)</span>
                </a>
              ) : null}
            </div>
            );
          })
        )}
        {points.kind === "ready" && points.points.some((p) => pickupMapLink(p.latitude, p.longitude) !== null) ? <p className="mt-2 text-gris">Mira dónde queda cada punto antes de elegirlo.</p> : null}
      </fieldset>

      {otherPointLink ? (
        <section data-testid="recogida-otro-punto" aria-labelledby="recogida-otro-punto-titulo" className="flex flex-col gap-3 rounded-lg border border-dashed border-azul bg-azul-claro p-4 md:flex-row md:items-center md:justify-between md:gap-6">
          <div>
            <h2 id="recogida-otro-punto-titulo" className="mb-1 text-base font-semibold text-azul-oscuro">¿Ningún punto te queda bien?</h2>
            <p className="text-azul-oscuro">Escríbenos por WhatsApp para acordar otro punto de encuentro. Tiene un costo adicional.</p>
          </div>
          <a
            data-testid="recogida-otro-punto-whatsapp"
            href={otherPointLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-md border border-azul bg-white px-4 py-2 text-center font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul md:w-auto"
          >
            <WhatsAppIcon />
            Acordar otro punto por WhatsApp
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
            </svg>
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        </section>
      ) : null}

      <PickupHoursPicker
        prefix="recogida"
        state={hours}
        date={date}
        start={start}
        onDate={(d) => { setPickupError(undefined); update({ pickup: pointId ? { pointId, date: d, start: "" } : null }); }}
        onStart={(s) => { setPickupError(undefined); update({ pickup: pointId ? { pointId, date, start: s } : null }); }}
        onReload={reloadHours}
      />
      {pickupError ? <ErrorMessage testId="recogida-error-recogida">{pickupError}</ErrorMessage> : null}

      <ContactFields prefix="recogida" draft={draft} update={update} errors={errors} setErrors={setErrors} />

      <PaymentChoice prefix="recogida" legend="Pagas al recoger" value={method} onChange={(paymentMethod) => update({ paymentMethod })} methods={hasAccounts ? ["Cash", "Transfer"] : ["Cash"]} />

      <section data-testid="recogida-resumen" className="rounded-xl border border-borde bg-white p-5">
        {loadingCart ? (
          <p data-testid="recogida-cargando" role="status" className="text-gris">
            Revisando tu carrito…
          </p>
        ) : failedRead && failedRead.state.kind === "error" ? (
          <div className="flex flex-col items-start gap-3">
            <ErrorMessage testId="recogida-error-carrito">{failedRead.state.message}</ErrorMessage>
            <Button testId="recogida-reintentar" onClick={reloadCart}>
              Reintentar
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col">
            {entries.map((e) => (
              <li key={e.line.id} data-testid={`recogida-linea-${e.line.id}`} className="border-b border-borde py-3 first:pt-0">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 break-words text-azul-oscuro">{e.state.kind === "ok" ? e.state.product.name : "Producto no disponible"}</span>
                  {e.state.kind === "ok" ? <span className="font-semibold">{pesos(e.state.product.price * e.line.quantity)}</span> : null}
                </div>
                {e.state.kind === "ok" ? <p className="text-gris">{e.line.quantity} × {pesos(e.state.product.price)}</p> : null}
                {lineProblem(e) ? (
                  <p data-testid={`recogida-linea-aviso-${e.line.id}`} role="alert" className="font-semibold text-rojo">
                    {lineProblem(e)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {blocked && !loadingCart && !failedRead ? (
          <Link data-testid="recogida-corregir-carrito" href="/carrito?pestana=electronicos" className="mt-2 inline-block font-semibold text-azul underline">
            Cambiar el carrito
          </Link>
        ) : null}
        <div data-testid="recogida-total" className="mt-3 flex items-baseline justify-between pt-1 text-[19px] font-semibold text-azul-oscuro">
          <span>Total</span>
          <span>{pesos(total)}</span>
        </div>
      </section>

      <p data-testid="recogida-plazo" className="text-[15px] text-[#7A4800]">
        Tu orden queda pendiente hasta que la recojas. Si no recoges, la orden se cancela 48 horas después de la hora elegida.
      </p>

      <TermsAccept prefix="recogida" checked={draft.acceptedTerms} error={errors.acceptedTerms} onChange={(acceptedTerms) => { update({ acceptedTerms }); setErrors((c) => ({ ...c, acceptedTerms: undefined })); }} />

      {failure ? (
        <div className="flex flex-col items-start gap-2">
          <ErrorMessage testId="recogida-error">{failure.message}</ErrorMessage>
          {failure.shortages ? (
            <ul data-testid="recogida-existencia" className="list-disc pl-6">
              {failure.shortages.map((s) => (
                <li key={s.productId} data-testid={`recogida-existencia-${s.productId}`}>
                  {shortageText(s)}
                </li>
              ))}
            </ul>
          ) : null}
          {failure.cart ? (
            <Link data-testid="recogida-corregir" href="/carrito?pestana=electronicos" className="font-semibold text-azul underline">
              Cambiar el carrito
            </Link>
          ) : null}
        </div>
      ) : null}

      <Button testId="recogida-enviar" loading={sending} disabled={loadingCart || blocked || points.kind !== "ready"} onClick={() => void submit()}>
        Enviar orden
      </Button>
    </div>
  );
}

function describe(e: unknown): Failure {
  if (!(e instanceof ApiError)) return { message: GENERIC };
  if (e.code === "EXISTENCIA_INSUFICIENTE") {
    const shortages = (e.data as { lines?: StockShortageDto[] } | undefined)?.lines ?? [];
    return { message: "No alcanza la existencia. Baja las unidades o quita el producto.", shortages, cart: true };
  }
  if (e.code === "HORA_NO_DISPONIBLE") return { message: "Esa hora ya no está disponible. Elige otra; lo demás que escribiste se conserva." };
  if (e.code === "PUNTO_NO_ENCONTRADO") return { message: "Ese punto de recogida ya no está disponible. Elige otro." };
  if (e.code === "SOLICITUD_INVALIDA") {
    const fields = (e.data as { fields?: string[] } | undefined)?.fields ?? [];
    return { message: e.message, cart: fields.includes("items") };
  }
  return { message: e.message || GENERIC };
}
