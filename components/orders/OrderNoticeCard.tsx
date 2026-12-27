"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ApiError, getOrderNotice } from "@/lib/api/client";
import type { OrderNoticeDto, OrderNoticeStatus } from "@/lib/api/types";
import { attemptsText, noticeDate } from "@/lib/notices/format";

type State = { kind: "loading" } | { kind: "error" } | { kind: "missing" } | { kind: "ready"; notice: OrderNoticeDto };

const ICON_PROPS = { "aria-hidden": true, width: 16, height: 16, viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const BADGE: Record<OrderNoticeStatus, { label: string; style: string; icon: ReactNode }> = {
  Pending: {
    label: "Pendiente",
    style: "border-[#9A5B00] bg-[#FFF6E5] text-[#5C3600]",
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="10" cy="10" r="8" />
        <path d="M10 5.5V10L13 12" />
      </svg>
    ),
  },
  Sent: {
    label: "Enviado",
    style: "border-[#1E7B4F] bg-[#E7F4EC] text-[#14553A]",
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="10" cy="10" r="8" />
        <path d="M6.5 10.5L9 13L13.5 7.5" />
      </svg>
    ),
  },
  Failed: {
    label: "Fallido",
    style: "border-[#B3261E] bg-[#FDECEA] text-[#8C1D18]",
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="10" cy="10" r="8" />
        <path d="M7 7L13 13M13 7L7 13" />
      </svg>
    ),
  },
  NotConfigured: {
    label: "No configurado",
    style: "border-[#7C88A1] bg-fondo text-gris",
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="10" cy="10" r="8" />
        <path d="M6.5 10H13.5" />
      </svg>
    ),
  },
};

function message(notice: OrderNoticeDto): string {
  switch (notice.status) {
    case "Pending":
      return "Se enviará en unos minutos.";
    case "Sent":
      return notice.sentAt ? `Enviado el ${noticeDate(notice.sentAt)} (hora de Santo Domingo).` : "Enviado.";
    case "Failed":
      return `No se pudo enviar después de ${attemptsText(notice.attempts)}. Escribe al cliente por WhatsApp desde el número del negocio.`;
    case "NotConfigured":
      return "El aviso no está configurado en este servidor.";
  }
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <section data-testid="aviso-tarjeta" className="flex flex-col rounded-xl border border-borde bg-white p-5">
      <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Aviso por WhatsApp</h2>
      {children}
    </section>
  );
}

function Line({ label, testId, value }: { label: string; testId: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-borde py-1.5">
      <span className="text-gris">{label}</span>
      <span data-testid={testId} className="ml-auto whitespace-nowrap font-semibold text-azul-oscuro">{value}</span>
    </div>
  );
}

/**
 * 028.6 (AVI-08, diseños orden-aviso-*): el estado del aviso por WhatsApp de una orden del chatbot, solo para el administrador.
 * Sin botón de reenvío. Si la orden no tiene aviso (404 AVISO_NO_ENCONTRADO) no muestra nada. Nunca muestra la dirección ni el error del envío.
 */
export function OrderNoticeCard({ orderId }: { orderId: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getOrderNotice(orderId).then(
      (notice) => {
        if (!cancelled) setState({ kind: "ready", notice });
      },
      (e: unknown) => {
        if (!cancelled) setState(e instanceof ApiError && e.code === "AVISO_NO_ENCONTRADO" ? { kind: "missing" } : { kind: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [orderId, attempt]);

  if (state.kind === "missing") return null;

  if (state.kind === "loading")
    return (
      <Shell>
        <div data-testid="aviso-cargando" role="status" aria-label="Cargando el aviso" className="mt-3 flex flex-col gap-3">
          <div className="h-[26px] w-[110px] animate-pulse rounded-[14px] bg-[#E3E7F0]" />
          <div className="h-3.5 w-[92%] animate-pulse rounded-md bg-[#E3E7F0]" />
          <div className="h-3.5 w-[70%] animate-pulse rounded-md bg-[#E3E7F0]" />
          <div className="h-3.5 w-[55%] animate-pulse rounded-md bg-[#E3E7F0]" />
        </div>
      </Shell>
    );

  if (state.kind === "error")
    return (
      <Shell>
        <div data-testid="aviso-error" role="alert" className="mt-3 flex items-start gap-2.5 rounded-lg border border-[#B3261E] bg-[#FDECEA] px-3.5 py-3 text-[#8C1D18]">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#B3261E" strokeWidth="2" strokeLinecap="round" className="flex-none">
            <circle cx="10" cy="10" r="8" />
            <path d="M10 6V11M10 14V14.1" />
          </svg>
          <p>No se pudo cargar el estado del aviso.</p>
        </div>
        <button
          type="button"
          data-testid="aviso-reintentar"
          onClick={() => {
            setState({ kind: "loading" });
            setAttempt((n) => n + 1);
          }}
          className="mt-3 flex min-h-12 w-full items-center justify-center rounded-md border border-azul bg-white px-4 font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
        >
          Reintentar
        </button>
      </Shell>
    );

  const { notice } = state;
  const badge = BADGE[notice.status];
  const last = notice.lastAttemptAt ? noticeDate(notice.lastAttemptAt) : notice.status === "Pending" ? "Aún sin intentos" : "Sin intentos";
  return (
    <Shell>
      <p className="mt-2.5">
        <span data-testid="aviso-estado" className={`inline-flex items-center gap-1.5 rounded-[14px] border px-3 py-1 text-sm font-semibold leading-[1.3] ${badge.style}`}>
          {badge.icon}
          {badge.label}
        </span>
      </p>
      <p className="mt-2.5">{message(notice)}</p>
      <div className="mt-3">
        <Line label="Intentos" testId="aviso-intentos" value={attemptsText(notice.attempts)} />
        <Line label="Último intento" testId="aviso-fecha" value={last} />
      </div>
      <p className="mt-2.5 text-sm text-gris">El aviso no incluye datos personales.</p>
      {notice.status === "NotConfigured" ? <p className="mt-1.5 text-sm text-gris">Sin la dirección del aviso configurada, no se envía nada. Las órdenes funcionan igual.</p> : null}
    </Shell>
  );
}
