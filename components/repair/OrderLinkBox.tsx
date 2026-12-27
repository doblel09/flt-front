"use client";

import { useEffect, useRef, useState } from "react";

const COPIED_MS = 4000;

/** «8095550100» o «809-555-0100» → «809 555 0100». Lo que no tenga 10 cifras se deja como se escribió. */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return ten.length === 10 ? `${ten.slice(0, 3)} ${ten.slice(3, 6)} ${ten.slice(6)}` : phone.trim();
}

/** Cómo le avisamos al cliente: por correo si lo dejó; si no, por WhatsApp al número que escribió (REP-08). */
export function ContactNote({ prefix, email, phone }: { prefix: string; email: string | null; phone: string }) {
  return (
    <p data-testid={`${prefix}-listo-contacto`} className="break-words text-gris">
      {email ? (
        <>
          Te mandamos los detalles a <strong className="font-semibold text-azul-oscuro">{email}</strong>.
        </>
      ) : (
        <>
          Te escribiremos por WhatsApp al número <strong className="font-semibold text-azul-oscuro">{formatPhone(phone)}</strong>.
        </>
      )}
    </p>
  );
}

type Copy = "idle" | "copied" | "failed";

/**
 * El enlace privado de la orden (REP-08, diseños reparar-5-listo-enlace y recogida-listo-enlace): siempre visible, con «Copiar enlace».
 * Al copiar dice «Enlace copiado» 4 segundos. Si el navegador no deja copiar, avisa y deja el enlace seleccionado para copiarlo a mano.
 */
export function OrderLinkBox({ prefix, trackingCode }: { prefix: string; trackingCode: string }) {
  const [copy, setCopy] = useState<Copy>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urlBox = useRef<HTMLParagraphElement>(null);
  const url = `${window.location.origin}/mi-orden/${trackingCode}`;

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const selectLink = () => {
    const box = urlBox.current;
    if (!box) return;
    const range = document.createRange();
    range.selectNodeContents(box);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  const onCopy = async () => {
    if (timer.current) clearTimeout(timer.current);
    try {
      if (!navigator.clipboard) throw new Error("sin portapapeles");
      await navigator.clipboard.writeText(url);
      setCopy("copied");
      timer.current = setTimeout(() => setCopy("idle"), COPIED_MS);
    } catch {
      setCopy("failed");
      selectLink();
    }
  };

  const copied = copy === "copied";
  return (
    <div data-testid={`${prefix}-listo-enlace`} className="flex flex-col gap-3 rounded-lg bg-azul-claro p-4">
      <h2 className="font-semibold text-azul-oscuro">Guarda este enlace para ver tu orden</h2>
      <p ref={urlBox} data-testid={`${prefix}-listo-enlace-url`} className="rounded-md border border-borde-campo bg-white px-3.5 py-3 text-[15px] [overflow-wrap:anywhere]">
        {url}
      </p>
      <button
        type="button"
        data-testid={`${prefix}-listo-copiar`}
        onClick={() => void onCopy()}
        className={`flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul ${copied ? "border-2 border-verde bg-white text-verde" : "bg-azul text-white"}`}
      >
        {copied ? (
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12.5l5 5L20 6.5" />
          </svg>
        ) : null}
        {copied ? "Enlace copiado" : "Copiar enlace"}
      </button>
      <p role="status" aria-live="polite" data-testid={`${prefix}-listo-copiado`} className="text-sm text-gris">
        {copied ? "Copiado. Puedes pegarlo en tus notas o en un mensaje." : copy === "failed" ? "No pudimos copiarlo. Selecciona el enlace y cópialo." : "Lo necesitas para volver a ver tu orden."}
      </p>
    </div>
  );
}
