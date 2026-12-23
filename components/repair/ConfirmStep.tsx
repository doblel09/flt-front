"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, createRepair } from "@/lib/api/client";
import type { CreateRepairRequest, OrderCreatedDto, PaymentMethod } from "@/lib/api/types";
import { pesos } from "@/lib/visits/money";
import { useRepairDraft } from "@/lib/repair/draft";
import { appointmentText } from "@/lib/repair/appointmentText";
import { contactErrors } from "@/lib/repair/validation";
import type { ContactErrors } from "@/lib/repair/validation";

const SERVICE = "Evaluación de intercomunicador";
const GENERIC = "No pudimos enviar tu solicitud. Intenta de nuevo; lo que escribiste sigue aquí.";

/** A qué paso lleva cada campo que el servidor puede señalar. */
const FIELD_STEP: Record<string, { label: string; href: string }> = {
  brand: { label: "la marca", href: "/reparar" },
  otherBrand: { label: "la marca", href: "/reparar" },
  symptoms: { label: "los síntomas", href: "/reparar" },
  description: { label: "la descripción del problema", href: "/reparar" },
  propertyType: { label: "dónde está instalado", href: "/reparar" },
  photos: { label: "las fotos", href: "/reparar" },
  address: { label: "la dirección", href: "/reparar/ubicacion" },
  city: { label: "la ciudad", href: "/reparar/ubicacion" },
  location: { label: "el punto en el mapa", href: "/reparar/ubicacion" },
  holdId: { label: "la hora de la cita", href: "/reparar/cita" },
};

type Failure = { message: string; fix?: { label: string; href: string } };

/**
 * Paso 4 de 4: Revisa y envía (012, diseño reparar-4-confirmar). Pide nombre, celular y correo, resume la solicitud con
 * enlaces para cambiar cada parte, el método de pago y los términos. Si algo falla, lo escrito se conserva.
 */
export function ConfirmStep() {
  const { draft, update, clear, ready } = useRepairDraft();
  const [errors, setErrors] = useState<ContactErrors>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [sending, setSending] = useState(false);
  const [created, setCreated] = useState<OrderCreatedDto | null>(null);

  if (!ready) return null;

  if (created)
    return (
      <section data-testid="confirmar-listo" className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-6">
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Recibimos tu solicitud</h1>
        <p data-testid="confirmar-orden" className="text-xl font-bold text-azul-oscuro">
          Orden {created.number}
        </p>
        <p className="text-gris">
          {created.appointment ? "Tu cita está pendiente. Te escribiremos cuando la aprobemos." : "Tu solicitud está pendiente. Te escribiremos para coordinar la visita."} Te mandamos los detalles a {draft.email.trim() || "tu correo"}.
        </p>
        {created.total !== null ? <p data-testid="confirmar-listo-total" className="text-gris">Pagas al recibir la visita: <strong>{pesos(created.total)}</strong></p> : null}
      </section>
    );

  const { location, appointment } = draft;
  if (!location || !appointment || draft.brand === "")
    return (
      <p data-testid="confirmar-incompleto" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
        Primero completa los pasos anteriores. <Link href="/reparar" className="font-semibold text-azul underline">Empezar</Link>
      </p>
    );

  const hold = appointment.hold;
  const total = hold ? appointment.quote.total : null;

  const submit = async () => {
    const found = contactErrors(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;

    const body: CreateRepairRequest = {
      brandId: draft.brand === "other" ? null : draft.brand,
      otherBrand: draft.brand === "other" ? draft.otherBrand.trim() : null,
      model: draft.model.trim() || null,
      symptoms: draft.symptoms,
      description: draft.description.trim() || null,
      propertyType: draft.propertyType || null,
      address: location.address,
      city: location.city,
      reference: location.references || null,
      latitude: location.latitude,
      longitude: location.longitude,
      holdId: hold?.id ?? null,
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim(),
      paymentMethod: draft.paymentMethod,
      acceptedTerms: draft.acceptedTerms,
      photoIds: draft.photos.map((p) => p.id),
    };

    setSending(true);
    try {
      const order = await createRepair(body);
      clear();
      setCreated(order);
    } catch (e) {
      setFailure(describe(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Revisa y envía</h1>

      <Field testId="confirmar-nombre" label="Nombre" placeholder="Nombre y apellido" autoComplete="name" maxLength={100} value={draft.name} error={errors.name}
        onChange={(e) => { update({ name: e.target.value }); setErrors((c) => ({ ...c, name: undefined })); }} />
      <Field testId="confirmar-celular" label="Celular" placeholder="809 000 0000" type="tel" inputMode="tel" autoComplete="tel" value={draft.phone} error={errors.phone}
        onChange={(e) => { update({ phone: e.target.value }); setErrors((c) => ({ ...c, phone: undefined })); }} />
      <Field testId="confirmar-correo" label="Correo" placeholder="nombre@correo.com" type="email" autoComplete="email" maxLength={254} value={draft.email} error={errors.email}
        onChange={(e) => { update({ email: e.target.value }); setErrors((c) => ({ ...c, email: undefined })); }} />

      <section data-testid="confirmar-resumen" className="rounded-xl border border-borde bg-white p-5">
        <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Tu solicitud</h2>
        <dl className="mt-3 flex flex-col">
          <Row testId="servicio" label="Servicio" value={SERVICE} href="/reparar" />
          <Row testId="direccion" label="Dirección" value={`${location.address}, ${location.city}`} href="/reparar/ubicacion" />
          <Row testId="cita" label="Cita" value={hold ? appointmentText(hold.date, hold.start) : "Te escribiremos para coordinar la visita"} href="/reparar/cita" />
        </dl>
        <div data-testid="confirmar-total" className="mt-3 flex items-baseline justify-between border-t border-borde pt-4">
          <span className="font-titulo text-xl font-bold text-azul-oscuro">Total de la visita</span>
          <span className="text-xl font-bold text-azul-oscuro">{total === null ? "Lo confirmamos contigo" : pesos(total)}</span>
        </div>
      </section>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-titulo text-lg font-semibold text-azul-oscuro">Pagas al recibir la visita</legend>
        <div className="grid grid-cols-2 gap-3">
          {([["Cash", "Efectivo"], ["Transfer", "Transferencia"]] as [PaymentMethod, string][]).map(([value, label]) => (
            <label key={value} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg border-2 px-4 ${draft.paymentMethod === value ? "border-azul bg-azul-claro" : "border-borde bg-white"}`}>
              <input type="radio" name="confirmar-pago" data-testid={`confirmar-pago-${value}`} checked={draft.paymentMethod === value} onChange={() => update({ paymentMethod: value })} className="size-5 accent-azul" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-3">
          <input type="checkbox" data-testid="confirmar-terminos" checked={draft.acceptedTerms} aria-invalid={errors.acceptedTerms ? true : undefined}
            onChange={(e) => { update({ acceptedTerms: e.target.checked }); setErrors((c) => ({ ...c, acceptedTerms: undefined })); }} className="mt-1 size-6 accent-azul" />
          <span>Acepto los términos y condiciones y el uso de mis datos.</span>
        </label>
        <a href="/terminos" target="_blank" rel="noreferrer" data-testid="confirmar-terminos-enlace" className="ml-9 font-medium text-azul underline">
          Ver cómo usamos tus datos
        </a>
        {errors.acceptedTerms ? <p data-testid="confirmar-terminos-error" role="alert" className="ml-9 text-sm text-rojo">{errors.acceptedTerms}</p> : null}
      </div>

      {failure ? (
        <div className="flex flex-col items-start gap-2">
          <ErrorMessage testId="confirmar-error">{failure.message}</ErrorMessage>
          {failure.fix ? (
            <Link data-testid="confirmar-corregir" href={failure.fix.href} className="font-semibold text-azul underline">
              Cambiar {failure.fix.label}
            </Link>
          ) : null}
        </div>
      ) : null}

      <Button testId="confirmar-enviar" loading={sending} onClick={() => void submit()}>
        Enviar solicitud
      </Button>
    </div>
  );
}

function Row({ testId, label, value, href }: { testId: string; label: string; value: string; href: string }) {
  return (
    <div data-testid={`confirmar-${testId}`} className="flex items-start justify-between gap-4 border-t border-borde py-3 first:border-t-0">
      <div>
        <dt className="text-gris">{label}</dt>
        <dd className="text-lg text-azul-oscuro">{value}</dd>
      </div>
      <Link data-testid={`confirmar-${testId}-cambiar`} href={href} className="font-semibold text-azul underline">
        Cambiar
      </Link>
    </div>
  );
}

function describe(e: unknown): Failure {
  if (!(e instanceof ApiError)) return { message: GENERIC };
  if (e.code === "HORA_NO_DISPONIBLE" || e.code === "APARTADO_NO_ENCONTRADO")
    return { message: "Esa hora ya no está disponible. Elige otra; lo demás que escribiste se conserva.", fix: { label: "la hora de la cita", href: "/reparar/cita" } };
  if (e.code === "FUERA_DE_COBERTURA") return { message: e.message, fix: { label: "la ubicación", href: "/reparar/ubicacion" } };
  if (e.code === "SOLICITUD_INVALIDA") {
    const fields = ((e.data as { fields?: string[] } | undefined)?.fields ?? []).filter((f) => FIELD_STEP[f]);
    const first = fields[0] ? FIELD_STEP[fields[0]] : undefined;
    return { message: first ? `Revisa ${first.label}: ${e.message}` : e.message, fix: first };
  }
  return { message: e.message || GENERIC };
}
