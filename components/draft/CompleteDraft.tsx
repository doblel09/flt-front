"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AppointmentStep } from "@/components/appointment/AppointmentStep";
import type { AppointmentChoice } from "@/components/appointment/AppointmentStep";
import { DraftSuccess } from "@/components/draft/DraftSuccess";
import { DraftSummary, draftTotal } from "@/components/draft/DraftSummary";
import { LocationStep } from "@/components/location/LocationStep";
import type { VisitLocation } from "@/components/location/LocationStep";
import { PickupHoursPicker } from "@/components/pickup/PickupHoursPicker";
import { ContactFields, PaymentChoice, TermsAccept } from "@/components/repair/ConfirmParts";
import { ApartmentsField } from "@/components/repair/ApartmentsField";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { LinkButton } from "@/components/ui/LinkButton";
import { ApiError, completeDraft, getTransferAccounts } from "@/lib/api/client";
import type { CompleteDraftRequest, DraftCompletedDto, PaymentMethod, PropertyType, PublicDraftDto } from "@/lib/api/types";
import { usePickupHours } from "@/lib/pickup/usePickupHours";
import { apartmentError, parseApartments } from "@/lib/repair/apartments";
import { EMPTY_DRAFT } from "@/lib/repair/draft";
import type { RepairDraft } from "@/lib/repair/draft";
import { PROPERTIES } from "@/lib/repair/labels";
import { contactErrors } from "@/lib/repair/validation";
import type { ContactErrors } from "@/lib/repair/validation";
import { useBusiness } from "@/lib/site/business";
import { otherPickupPointMessage, whatsAppTextLink } from "@/lib/site/whatsapp";
import { pesos } from "@/lib/visits/money";

const GENERIC = "No pudimos enviar tu orden. Intenta de nuevo; lo que escribiste sigue aquí.";
const CONTACT_FIELDS = ["name", "phone", "email", "propertyType", "apartmentCount", "address", "city", "location"];

type Failure = { message: string; detail?: string; retry?: boolean; toLocation?: boolean; toData?: boolean };
type Shortage = { productId: string; available: number };

const scrollTop = () => {
  try {
    window.scrollTo({ top: 0 });
  } catch {
    /* sin desplazamiento: no pasa nada */
  }
};

/** El encabezado de los dos pasos: «Volver» (solo en el 2), «Paso N de 2» y la barra de avance. */
function Header({ step, onBack }: { step: 1 | 2; onBack: () => void }) {
  return (
    <header className="-mx-5 border-b border-borde bg-white">
      <div className="flex min-h-14 items-center justify-between px-5 py-2">
        {step === 2 ? <LinkButton testId="completar-volver" onClick={onBack}>Volver</LinkButton> : <span />}
        <span data-testid="completar-paso" className="text-gris">Paso {step} de 2</span>
      </div>
      <div className="h-1 bg-borde" aria-hidden="true">
        <div className="h-full bg-azul" style={{ width: `${step * 50}%` }} />
      </div>
    </header>
  );
}

/**
 * Completar el borrador del chat (028.5, diseños completar-borrador-*). Paso 1: el resumen, los datos del cliente y la dirección
 * (reparación e instalación) o el punto de recogida (electrónicos). Paso 2: día y hora, forma de pago y términos, y el envío.
 * Reutiliza los componentes de la web (contacto, ubicación con mapa, horas con apartado, recogida, términos, enlace de la orden).
 * Todo lo que escribe el cliente vive solo en memoria: nada de esto va al almacenamiento del navegador, y el servidor vuelve a calcular precios, cobro, horas y existencia.
 */
export function CompleteDraft({ code, draft, onInvalid }: { code: string; draft: PublicDraftDto; onInvalid: () => void }) {
  const type = draft.type;
  const isElectronics = type === "Electronics";
  const { state: business } = useBusiness();

  const chatApartments = draft.repair?.apartmentCount ?? null;
  // 028.8: el tipo de inmueble que dijo el cliente en el chat (reparación e instalación). La cantidad se conserva aunque cambie de tipo.
  const chatType: PropertyType | null = isElectronics ? null : (draft.propertyType ?? null);
  const hasPropertySelector = type === "Repair" || type === "Installation";
  const [form, setForm] = useState<RepairDraft>({ ...EMPTY_DRAFT, propertyType: chatType ?? "", apartmentCount: chatApartments ? String(chatApartments) : "" });
  const update = useCallback((change: Partial<RepairDraft>) => setForm((current) => ({ ...current, ...change })), []);
  const [step, setStep] = useState<1 | 2>(1);
  const [location, setLocation] = useState<VisitLocation | null>(null);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [propertyError, setPropertyError] = useState<string | undefined>();
  const [apartmentsError, setApartmentsError] = useState<string | undefined>();
  const [pick, setPick] = useState<{ date: string; start: string }>({ date: "", start: "" });
  const [hourError, setHourError] = useState<string | undefined>();
  const [hasAccounts, setHasAccounts] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [hourTaken, setHourTaken] = useState(false);
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [sending, setSending] = useState(false);
  const sendingNow = useRef(false);
  const lastSend = useRef<(() => void) | null>(null);
  const [created, setCreated] = useState<{ order: DraftCompletedDto; withHold: boolean; method: PaymentMethod } | null>(null);

  const lines = useMemo(() => draft.lines ?? [], [draft.lines]);
  const items = useMemo(() => lines.map((l) => ({ productId: l.productId, quantity: l.quantity })), [lines]);
  const point = draft.pickupPoint;
  const { state: hours, reload: reloadHours } = usePickupHours(isElectronics ? (point?.id ?? null) : null);

  // La transferencia solo se ofrece si hay cuentas activas, como en la orden de tienda (TIE-02).
  useEffect(() => {
    if (!isElectronics) return;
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
  }, [isElectronics]);

  // Lo que ya no se puede ordenar: productos que dejaron de venderse o que el servidor dijo que no alcanzan.
  const blocked = lines.filter((l) => !l.available || shortages.some((s) => s.productId === l.productId));
  const method: PaymentMethod = isElectronics && !hasAccounts ? "Cash" : form.paymentMethod;

  const termsErrors = (): ContactErrors => contactErrors({ ...form, acceptedTerms: true });

  /** Paso 1: los datos del cliente (los términos se piden en el paso 2) y, en reparación, el tipo de inmueble. */
  const checkStep1 = (): boolean => {
    const found = termsErrors();
    setErrors(found);
    const property = type === "Repair" && form.propertyType === "" ? "Elige dónde está instalado." : undefined;
    setPropertyError(property);
    const apartments = type === "Repair" && form.propertyType === "Building" ? apartmentError(form.apartmentCount) : undefined;
    setApartmentsError(apartments);
    return Object.keys(found).length === 0 && !property && !apartments;
  };

  const goToStep = (next: 1 | 2) => {
    setFailure(null);
    setHourTaken(false);
    setStep(next);
    scrollTop();
  };

  const toStep1 = () => goToStep(1);

  async function send(body: CompleteDraftRequest, withHold: boolean) {
    if (sendingNow.current) return;
    sendingNow.current = true;
    setSending(true);
    setFailure(null);
    setHourTaken(false);
    lastSend.current = () => void send(body, withHold);
    try {
      const order = await completeDraft(code, body);
      setCreated({ order, withHold, method: body.paymentMethod });
      scrollTop();
    } catch (e) {
      handleFailure(e);
    } finally {
      sendingNow.current = false;
      setSending(false);
    }
  }

  function handleFailure(e: unknown) {
    if (!(e instanceof ApiError)) return setFailure({ message: GENERIC, retry: true });
    if (e.code === "ENLACE_NO_VALIDO") return onInvalid();
    if (e.code === "SIN_CONEXION") return setFailure({ message: e.message, retry: true });
    if (e.code === "HORA_NO_DISPONIBLE" || e.code === "APARTADO_NO_ENCONTRADO") {
      // Esa hora ya no sirve: se piden otra vez las horas libres sin perder lo demás.
      setHourTaken(true);
      if (isElectronics) {
        setPick((current) => ({ ...current, start: "" }));
        reloadHours();
      } else setRefresh((n) => n + 1);
      return;
    }
    if (e.code === "EXISTENCIA_INSUFICIENTE") {
      const found = (e.data as { lines?: Shortage[] } | undefined)?.lines ?? [];
      setShortages(found);
      const soldOut = found.some((s) => s.available === 0);
      return setFailure({ message: e.message, detail: `${soldOut ? "Otra persona se llevó la última unidad. " : ""}No se creó tu orden.` });
    }
    if (e.code === "FUERA_DE_COBERTURA") return setFailure({ message: e.message, toLocation: true });
    if (e.code === "SOLICITUD_INVALIDA") {
      const fields = (e.data as { fields?: string[] } | undefined)?.fields ?? [];
      return setFailure({ message: e.message, toData: fields.some((f) => CONTACT_FIELDS.includes(f)) });
    }
    setFailure({ message: e.message || GENERIC, retry: e.code === "ERROR_DESCONOCIDO" });
  }

  const baseBody = (): CompleteDraftRequest => ({
    name: form.name.trim(),
    phone: form.phone.trim(),
    ...(form.email.trim() ? { email: form.email.trim() } : {}),
    paymentMethod: method,
    acceptedTerms: form.acceptedTerms,
  });

  /** Paso 2 de reparación e instalación: la hora ya está apartada; se revisan los términos y se envía. */
  const submitVisit = (choice: AppointmentChoice) => {
    if (!form.acceptedTerms) return setErrors((c) => ({ ...c, acceptedTerms: termsErrors().acceptedTerms ?? "Para enviar tu solicitud, acepta los términos y el uso de tus datos." }));
    if (!location) return toStep1();
    void send(
      {
        ...baseBody(),
        ...(hasPropertySelector && form.propertyType !== "" ? { propertyType: form.propertyType as PropertyType } : {}),
        ...(type === "Repair" && form.propertyType === "Building" ? { apartmentCount: parseApartments(form.apartmentCount) } : {}),
        address: location.address,
        city: location.city,
        reference: location.references || null,
        latitude: location.latitude,
        longitude: location.longitude,
        holdId: choice.hold?.id ?? null,
      },
      choice.hold !== null,
    );
  };

  // --- electrónicos: día y hora con el cupo del punto, abiertos en el día del chat ---
  const days = hours.kind === "ready" ? hours.days : [];
  const chatDate = draft.requestedDate;
  const chatInDays = chatDate !== null && days.some((d) => d.date === chatDate);
  const chatLost = isElectronics && chatDate !== null && hours.kind === "ready" && !chatInDays;
  const pickedDate = days.some((d) => d.date === pick.date) ? pick.date : "";
  const date = pickedDate || (chatInDays ? (chatDate ?? "") : chatDate ? "" : (days[0]?.date ?? ""));
  const start = days.find((d) => d.date === date)?.slots.some((s) => s.start === pick.start) ? pick.start : "";

  const submitPickup = () => {
    const termsMissing = !form.acceptedTerms;
    setErrors((c) => ({ ...c, acceptedTerms: termsMissing ? "Para enviar tu orden, acepta los términos y el uso de tus datos." : undefined }));
    const hourMissing = !date || !start;
    setHourError(hourMissing ? "Elige el día y la hora de recogida." : undefined);
    if (termsMissing || hourMissing) return;
    void send({ ...baseBody(), date, start }, false);
  };

  if (created)
    return (
      <DraftSuccess type={type} order={created.order} withHold={created.withHold} phone={form.phone} email={form.email.trim() || null} method={created.method === "Transfer" ? "Transfer" : "Cash"} />
    );

  const terms = (
    <TermsAccept
      prefix="completar"
      checked={form.acceptedTerms}
      error={errors.acceptedTerms}
      onChange={(acceptedTerms) => {
        update({ acceptedTerms });
        setErrors((c) => ({ ...c, acceptedTerms: undefined }));
      }}
    />
  );

  const whatsApp = business.kind === "ok" ? business.business.whatsApp : null;
  const otherPointLink = whatsAppTextLink(whatsApp, otherPickupPointMessage(lines.map((l) => ({ name: l.name, quantity: l.quantity }))));
  const soldOutLink = whatsAppTextLink(whatsApp, `Hola, ${blocked.length === 1 ? "este producto de mi orden del chat ya no está disponible" : "estos productos de mi orden del chat ya no están disponibles"}: ${blocked.map((l) => `${l.quantity} × ${l.name}`).join("; ")}. ¿Me ayudan?`);

  const banners: ReactNode = (
    <>
      {hourTaken ? (
        <div data-testid="completar-hora-ocupada" role="alert" className="rounded-lg border border-rojo bg-[#FDECEA] p-4 text-rojo">
          <p className="font-semibold">Esa hora ya no está disponible. Elige otra.</p>
          <p>Actualizamos las horas libres.</p>
        </div>
      ) : null}
      {failure ? (
        <div className="flex flex-col items-start gap-3">
          <div data-testid="completar-error" role="alert" className="w-full rounded-lg border border-rojo bg-[#FDECEA] p-4 text-rojo">
            <p className="font-semibold">{failure.message}</p>
            {failure.detail ? <p>{failure.detail}</p> : null}
          </div>
          {failure.retry ? (
            <Button testId="completar-reintentar" loading={sending} onClick={() => lastSend.current?.()}>
              Reintentar
            </Button>
          ) : null}
          {failure.toLocation ? (
            <LinkButton testId="completar-corregir-ubicacion" onClick={toStep1}>
              Cambiar la ubicación
            </LinkButton>
          ) : null}
          {failure.toData ? (
            <LinkButton testId="completar-corregir-datos" onClick={toStep1}>
              Revisar mis datos
            </LinkButton>
          ) : null}
        </div>
      ) : null}
    </>
  );

  const soldOutCard: ReactNode = blocked.length > 0 ? (
    <section data-testid="completar-agotado" className="flex flex-col gap-3 rounded-xl border border-borde bg-white p-4">
      {blocked.map((l) => {
        const short = shortages.find((s) => s.productId === l.productId);
        return (
          <p key={l.productId} data-testid={`completar-agotado-${l.productId}`} className="flex items-baseline justify-between gap-3 text-azul-oscuro">
            <span className="min-w-0 break-words">{l.name} × {l.quantity}</span>
            <strong className="shrink-0 text-rojo">{short && short.available > 0 ? `Quedan ${short.available}` : "Agotado"}</strong>
          </p>
        );
      })}
      {soldOutLink ? (
        <a
          data-testid="completar-agotado-whatsapp"
          href={soldOutLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[52px] items-center justify-center rounded-md bg-verde px-5 py-2 font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
        >
          Escribir por WhatsApp
          <span className="sr-only"> (se abre en otra pestaña)</span>
        </a>
      ) : null}
    </section>
  ) : null;

  // ----------------------------------------------------------------- paso 2
  if (step === 2 && isElectronics && point)
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
        <Header step={2} onBack={toStep1} />
        {banners}
        {chatLost ? (
          <div data-testid="completar-dia-chat-sin-horas" role="alert" className="rounded-lg border border-ocre bg-[#FFF6E5] p-4">
            <p className="font-semibold text-azul-oscuro">El día que elegiste en el chat ya no tiene horas</p>
            <p className="text-azul-oscuro">Elige otro de los días disponibles.</p>
          </div>
        ) : null}
        <div>
          <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Elige día y hora</h1>
          <p className="mt-2 break-words text-gris">Recoges en {point.name}, {point.address}.</p>
        </div>
        {soldOutCard}
        <PickupHoursPicker
          prefix="completar"
          state={hours}
          date={date}
          start={start}
          chatDate={chatDate}
          onDate={(d) => { setHourError(undefined); setPick({ date: d, start: "" }); }}
          onStart={(s) => { setHourError(undefined); setPick({ date, start: s }); }}
          onReload={reloadHours}
        />
        {hourError ? <ErrorMessage testId="completar-error-hora">{hourError}</ErrorMessage> : null}
        <div data-testid="completar-total" className="flex items-baseline justify-between rounded-xl border border-borde bg-white p-5 font-titulo text-xl font-bold text-azul-oscuro">
          <span>Total</span>
          <span>{pesos(draftTotal(lines))}</span>
        </div>
        <p data-testid="completar-plazo" className="font-semibold text-ocre">
          La recogida queda pendiente hasta que la aprobemos. Si no recoges, la orden se cancela 48 horas después de la hora elegida.
        </p>
        <PaymentChoice prefix="completar" legend="Pagas al recoger" value={method} onChange={(paymentMethod) => update({ paymentMethod })} methods={hasAccounts ? ["Cash", "Transfer"] : ["Cash"]} />
        {terms}
        <Button testId="completar-enviar" loading={sending} disabled={blocked.length > 0} onClick={submitPickup}>
          Enviar orden
        </Button>
      </main>
    );

  if (step === 2 && location && !isElectronics)
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
        <Header step={2} onBack={toStep1} />
        {banners}
        {soldOutCard}
        <AppointmentStep
          key={refresh}
          latitude={location.latitude}
          longitude={location.longitude}
          city={location.city}
          kind={type === "Installation" ? "equipment" : "repair"}
          items={type === "Installation" ? items : undefined}
          preferredDate={draft.requestedDate}
          onChangeLocation={toStep1}
          onContinue={submitVisit}
          continueLabel={type === "Repair" ? "Enviar solicitud" : "Enviar pedido"}
          continueBusy={sending}
          continueDisabled={blocked.length > 0}
          extra={
            <>
              <PaymentChoice prefix="completar" legend={type === "Repair" ? "Pagas después de recibir la visita" : "Forma de pago"} value={form.paymentMethod} onChange={(paymentMethod) => update({ paymentMethod })} />
              {terms}
            </>
          }
        />
      </main>
    );

  // 028.8: el selector va dentro de «¿Dónde es la visita?», debajo de Ciudad; la cantidad, justo debajo. El tipo de inmueble solo es obligatorio en reparación.
  // «Del chat» marca lo que trajo el borrador y se quita si el cliente cambia el tipo. La cantidad sigue en memoria aunque se oculte.
  const propertyFields: ReactNode = hasPropertySelector ? (
    <>
      <fieldset data-testid="completar-tipo-campo" className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <legend className="float-left p-0 font-semibold text-azul-oscuro">¿Dónde está instalado?</legend>
          {chatType && form.propertyType === chatType ? (
            <span data-testid="completar-tipo-chat" className="rounded-full bg-azul-claro px-3 py-1 text-sm font-semibold text-azul">
              Del chat
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {PROPERTIES.map((p) => (
            <label key={p.value} data-testid={`completar-tipo-${p.label}`} className={`flex min-h-[64px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1 break-words rounded-lg border-2 px-2 text-center ${form.propertyType === p.value ? "border-azul bg-azul-claro" : "border-borde bg-white"}`}>
              <input
                type="radio"
                name="completar-inmueble"
                data-testid={`completar-inmueble-${p.value}`}
                checked={form.propertyType === p.value}
                onChange={() => { update({ propertyType: p.value }); setPropertyError(undefined); }}
                className="size-5 radio-flt"
              />
              {p.label}
            </label>
          ))}
        </div>
        {propertyError ? <p data-testid="completar-inmueble-error" className="text-sm text-rojo">{propertyError}</p> : null}
      </fieldset>
      {type === "Repair" && form.propertyType === "Building" ? (
        <ApartmentsField
          testId="completar-apartamentos"
          label="Cantidad de apartamentos"
          help="Opcional. Nos ayuda a preparar la visita."
          placeholder="Ejemplo: 24"
          tag={chatApartments ? "Del chat" : undefined}
          value={form.apartmentCount}
          error={apartmentsError}
          onChange={(apartmentCount) => { update({ apartmentCount }); setApartmentsError(undefined); }}
        />
      ) : null}
    </>
  ) : null;

  // ----------------------------------------------------------------- paso 1
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-28">
      <Header step={1} onBack={toStep1} />
      <div>
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Completa tu orden</h1>
        <p className="mt-2 text-gris">Ya armamos lo que pediste en el chat. Solo faltan tus datos.</p>
      </div>

      <DraftSummary draft={draft} />

      <h2 className="font-titulo text-2xl font-bold text-azul-oscuro">Tus datos</h2>
      <ContactFields prefix="completar" draft={form} update={update} errors={errors} setErrors={setErrors} />

      {isElectronics ? (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="font-titulo text-2xl font-bold text-azul-oscuro">Punto de recogida</h2>
            <p className="text-gris">Confirma dónde vas a recoger tu orden.</p>
            {point ? (
              <div data-testid="completar-punto" className="flex items-center gap-3 rounded-lg border-2 border-azul bg-azul-claro px-4 py-3">
                <input type="radio" checked readOnly aria-label={point.name} className="size-[18px] radio-flt" />
                <span className="min-w-0">
                  <strong className="block break-words font-semibold">{point.name}</strong>
                  <span className="block break-words text-[15px] text-gris">{point.address}</span>
                </span>
              </div>
            ) : null}
            {otherPointLink ? (
              <a data-testid="completar-otro-punto-whatsapp" href={otherPointLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-azul underline">
                ¿Ningún punto te queda bien? Escríbenos por WhatsApp
                <span className="sr-only"> (se abre en otra pestaña)</span>
              </a>
            ) : null}
          </section>
          <Button testId="completar-continuar" onClick={() => { if (checkStep1()) goToStep(2); }}>
            Continuar
          </Button>
        </>
      ) : (
        <LocationStep
          embedded
          purpose={type === "Installation" ? "Equipment" : undefined}
          initial={location}
          beforeContinue={checkStep1}
          afterCity={propertyFields}
          onContinue={(loc) => {
            setLocation(loc);
            goToStep(2);
          }}
        />
      )}
    </main>
  );
}
