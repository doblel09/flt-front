"use client";

import { usePathname } from "next/navigation";
import { useBusiness } from "@/lib/site/business";
import { useWhatsAppSubjectValue } from "@/lib/site/subject";
import { pageSubject, siteWhatsAppLink } from "@/lib/site/whatsapp";

export function WhatsAppIcon({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1E7B4F" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" className={className}>
      <path d="M3.5 20.5L4.8 16.1A8.6 8.6 0 1 1 8.1 19.3Z" />
      <path d="M9 8.6C8.6 11.8 12 15.4 15.4 15.2L16 13.4L13.9 12.4L13 13.3C12 12.8 11.2 12 10.8 11L11.7 10.1L10.8 8Z" />
    </svg>
  );
}

/** Botón flotante de WhatsApp (SEG-04). Sin número del negocio no se dibuja. `subject` permite nombrar un equipo (019, 023). */
export function WhatsAppButton({ subject }: { subject?: string }) {
  const pathname = usePathname();
  const { state } = useBusiness();
  const pageNamed = useWhatsAppSubjectValue();
  if (state.kind !== "ok") return null;

  const href = siteWhatsAppLink(state.business.whatsApp, subject ?? pageNamed ?? pageSubject(pathname));
  if (!href) return null;

  return (
    <div className="pointer-events-none fixed bottom-6 right-4 z-20 md:right-6">
      <a
        data-testid="sitio-whatsapp"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Escribir por WhatsApp"
        className="pointer-events-auto flex size-[52px] items-center justify-center gap-2.5 rounded-full border border-[#C3CDE0] bg-white text-sm font-medium text-azul-oscuro shadow-md hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul md:h-[50px] md:w-auto md:px-5 md:pl-4"
      >
        <WhatsAppIcon />
        <span className="hidden md:inline">Escribir por WhatsApp</span>
      </a>
    </div>
  );
}
