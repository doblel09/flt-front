"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { useBusiness } from "@/lib/site/business";
import { whatsAppDigits } from "@/lib/site/whatsapp";
import { WhatsAppIcon } from "./WhatsAppButton";

const CARD = "flex flex-col items-start gap-2.5 rounded-[10px] border border-borde bg-white p-7";
const ACTION = "inline-flex min-h-[46px] items-center justify-center rounded-md border border-azul px-5 font-semibold";

/** Contacto (diseño contacto). Cada medio aparece solo si el administrador lo escribió; la dirección completa nunca. */
export function ContactView() {
  const { state, reload } = useBusiness();
  const business = state.kind === "ok" ? state.business : null;
  const whatsApp = business && whatsAppDigits(business.whatsApp) ? business.whatsApp : "";
  const email = business?.email ?? "";

  return (
    <main data-testid="contacto" className="mx-auto w-full max-w-[860px] flex-1 px-6 pb-20 pt-14">
      <h1 className="font-titulo text-4xl font-bold leading-tight">Contacto</h1>
      <p className="mb-8 mt-2.5 text-lg">Escríbenos por el medio que prefieras. Si ya tienes una orden, incluye su número.</p>

      {state.kind === "loading" && (
        <p data-testid="contacto-cargando" role="status" className="text-gris">
          Cargando los datos de contacto…
        </p>
      )}

      {state.kind === "error" && (
        <div className="flex flex-col items-start gap-4">
          <ErrorMessage testId="contacto-error">{state.message}</ErrorMessage>
          <Button testId="contacto-reintentar" onClick={reload}>
            Reintentar
          </Button>
        </div>
      )}

      {business && (
        <>
          {(whatsApp || email) && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-5">
              {whatsApp && (
                <section data-testid="contacto-whatsapp" className={CARD}>
                  <WhatsAppIcon />
                  <h2 className="mt-1 text-xl font-semibold">WhatsApp</h2>
                  <p data-testid="contacto-whatsapp-numero" className="mb-2.5 text-gris">{whatsApp}</p>
                  <a
                    data-testid="contacto-whatsapp-enlace"
                    href={`https://wa.me/${whatsAppDigits(whatsApp)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${ACTION} bg-azul text-white hover:bg-azul-oscuro`}
                  >
                    Escribir por WhatsApp
                  </a>
                </section>
              )}
              {email && (
                <section data-testid="contacto-correo" className={CARD}>
                  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#043CC8" strokeWidth="1.8" strokeLinejoin="round">
                    <rect x="3" y="5.5" width="18" height="13" rx="2" />
                    <path d="M3.5 7L12 13L20.5 7" />
                  </svg>
                  <h2 className="mt-1 text-xl font-semibold">Correo</h2>
                  <p data-testid="contacto-correo-direccion" className="mb-2.5 break-all text-gris">{email}</p>
                  <a data-testid="contacto-correo-enlace" href={`mailto:${email}`} className={`${ACTION} bg-white text-azul hover:bg-azul-claro`}>
                    Enviar un correo
                  </a>
                </section>
              )}
            </div>
          )}

          {!whatsApp && !email && (
            <p data-testid="contacto-sin-medios" className="rounded-[10px] border border-borde bg-white p-5 text-gris">
              Por ahora no hay un medio de contacto publicado. Vuelve a revisar pronto.
            </p>
          )}
        </>
      )}

      <section data-testid="contacto-datos" id="datos" className="mt-10 scroll-mt-4 border-t border-borde pt-7">
        <h2 className="font-titulo text-[22px] font-bold leading-tight">¿Quieres ver, corregir o borrar tus datos?</h2>
        <p className="mt-2.5 max-w-[40em]">
          Pídelo por WhatsApp o correo con tu nombre y el celular que usaste en la orden. Antes de hacerlo confirmaremos que eres tú.{" "}
          <Link data-testid="contacto-ver-terminos" href="/terminos" className="font-medium text-azul underline hover:text-azul-oscuro">
            Ver cómo usamos tus datos
          </Link>
        </p>
      </section>
    </main>
  );
}
