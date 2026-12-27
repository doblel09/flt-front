"use client";

import Link from "next/link";
import type { Dispatch, SetStateAction } from "react";
import { Field } from "@/components/ui/Field";
import type { PaymentMethod } from "@/lib/api/types";
import type { RepairDraft } from "@/lib/repair/draft";
import type { ContactErrors } from "@/lib/repair/validation";

const EMAIL_HELP = "Recomendado: te avisamos por aquí de cada cambio de tu orden. Si no lo pones, te escribimos por WhatsApp.";

type Edit = { /** Prefijo de los data-testid: «confirmar» por omisión. */ prefix?: string; draft: RepairDraft; update: (change: Partial<RepairDraft>) => void; errors: ContactErrors; setErrors: Dispatch<SetStateAction<ContactErrors>> };

/** Nombre, celular con WhatsApp y correo opcional del último paso. Los comparten la reparación (012) y la compra de equipos (021). */
export function ContactFields({ prefix = "confirmar", draft, update, errors, setErrors }: Edit) {
  return (
    <>
      <Field testId={`${prefix}-nombre`} label="Nombre" placeholder="Nombre y apellido" autoComplete="name" maxLength={100} value={draft.name} error={errors.name}
        onChange={(e) => { update({ name: e.target.value }); setErrors((c) => ({ ...c, name: undefined })); }} />
      <Field testId={`${prefix}-celular`} label="Celular con WhatsApp" placeholder="809 000 0000" type="tel" inputMode="tel" autoComplete="tel" value={draft.phone} error={errors.phone}
        onChange={(e) => { update({ phone: e.target.value }); setErrors((c) => ({ ...c, phone: undefined })); }} />
      <Field testId={`${prefix}-correo`} label="Correo (opcional)" help={EMAIL_HELP} placeholder="nombre@correo.com" type="email" autoComplete="email" maxLength={254} value={draft.email} error={errors.email}
        onChange={(e) => { update({ email: e.target.value }); setErrors((c) => ({ ...c, email: undefined })); }} />
    </>
  );
}

/** Efectivo o transferencia. */
export function PaymentChoice({ legend, value, onChange, prefix = "confirmar", methods = ["Cash", "Transfer"] }: { legend: string; value: PaymentMethod; onChange: (method: PaymentMethod) => void; prefix?: string; /** Cuáles se ofrecen (la tienda quita la transferencia si no hay cuentas). */ methods?: PaymentMethod[] }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-titulo text-lg font-semibold text-azul-oscuro">{legend}</legend>
      <div className="grid grid-cols-2 gap-3">
        {([["Cash", "Efectivo"], ["Transfer", "Transferencia"]] as [PaymentMethod, string][]).filter(([method]) => methods.includes(method)).map(([method, label]) => (
          <label key={method} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg border-2 px-4 ${value === method ? "border-azul bg-azul-claro" : "border-borde bg-white"}`}>
            <input type="radio" name={`${prefix}-pago`} data-testid={`${prefix}-pago-${method}`} checked={value === method} onChange={() => onChange(method)} className="size-5 radio-flt" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** La casilla de los términos y el enlace a cómo se usan los datos (SEG-06). */
export function TermsAccept({ checked, error, onChange, prefix = "confirmar" }: { checked: boolean; error?: string; onChange: (checked: boolean) => void; prefix?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-start gap-3">
        <input type="checkbox" data-testid={`${prefix}-terminos`} checked={checked} aria-invalid={error ? true : undefined} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-6 accent-azul" />
        <span>Acepto los términos y condiciones y el uso de mis datos.</span>
      </label>
      <a href="/terminos" target="_blank" rel="noreferrer" data-testid={`${prefix}-terminos-enlace`} className="ml-9 font-medium text-azul underline">
        Ver cómo usamos tus datos
      </a>
      {error ? <p data-testid={`${prefix}-terminos-error`} role="alert" className="ml-9 text-sm text-rojo">{error}</p> : null}
    </div>
  );
}

/** Una fila del resumen con su enlace «Cambiar». */
export function SummaryRow({ testId, label, value, href }: { testId: string; label: string; value: string; href: string }) {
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
