"use client";

import Link from "next/link";
import { useBusiness } from "@/lib/site/business";
import { whatsAppTextLink } from "@/lib/site/whatsapp";

export const NEW_LINK_MESSAGE = "Hola, mi enlace para completar la orden ya no funciona. ¿Me ayudan?";

/**
 * Enlace sin validez (BOR-06): el mismo aviso para uno vencido, usado, anulado o inexistente; no revela nada del borrador.
 * «Pedir un enlace nuevo» abre WhatsApp con el número del negocio y un mensaje prellenado; no se genera ningún enlace automático.
 */
export function DraftInvalid() {
  const { state } = useBusiness();
  const link = state.kind === "ok" ? whatsAppTextLink(state.business.whatsApp, NEW_LINK_MESSAGE) : null;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-5 py-6">
      <section data-testid="completar-invalido" className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-6">
        <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#043CC8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Este enlace ya no funciona</h1>
        <p className="text-lg text-azul-oscuro">El enlace venció, ya se usó o no es correcto.</p>
        <p className="text-gris">Escríbenos por WhatsApp y te ayudamos con un enlace nuevo.</p>
        {link ? (
          <>
            <a
              data-testid="completar-nuevo-enlace"
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[52px] items-center justify-center rounded-md bg-verde px-5 py-2 font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
            >
              Pedir un enlace nuevo
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </a>
            <p className="text-gris">Se abrirá WhatsApp con este mensaje: «{NEW_LINK_MESSAGE}»</p>
          </>
        ) : state.kind === "loading" ? null : (
          <p data-testid="completar-sin-whatsapp" className="font-semibold text-ocre">El negocio aún no publicó su número de WhatsApp.</p>
        )}
        <Link data-testid="completar-inicio" href="/" className="flex min-h-[52px] items-center justify-center rounded-md border border-azul bg-white font-semibold text-azul">
          Ir al inicio
        </Link>
      </section>
    </main>
  );
}
