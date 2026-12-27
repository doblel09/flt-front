"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/panel/Dialog";
import { ResponsiveList } from "@/components/panel/ResponsiveList";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getPanelDrafts, revokePanelDraft } from "@/lib/api/client";
import type { AdminDraftDto, DraftStatus } from "@/lib/api/types";
import { formatDraftMoment } from "./format";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; drafts: AdminDraftDto[] };

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const TYPE_LABEL: Record<string, string> = { Repair: "Reparación", Installation: "Instalación", Electronics: "Electrónicos" };
const STATUS_LABEL: Record<DraftStatus, string> = { Open: "Abierto", Expired: "Vencido", Revoked: "Anulado" };

const typeLabel = (d: AdminDraftDto) => TYPE_LABEL[d.type] ?? d.type;
const isOpen = (d: AdminDraftDto) => d.status === "Open";

async function fetchState(): Promise<State> {
  try {
    return { kind: "ready", drafts: await getPanelDrafts() };
  } catch {
    return { kind: "error" };
  }
}

/**
 * Los borradores del chatbot en Ajustes (028.5 BOR-12, solo administrador; diseños ajustes-borradores-chatbot-*): lista de
 * los abiertos y, en gris y sin acción, los vencidos o anulados que aún no se purgan, y «Anular» con confirmación.
 * Un borrador no tiene datos personales y la lista nunca trae el código del enlace.
 */
export function DraftsSection() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [revoking, setRevoking] = useState<AdminDraftDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchState().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const retry = () => {
    setState({ kind: "loading" });
    void fetchState().then(setState);
  };

  async function revoke(draft: AdminDraftDto) {
    setRevoking(null);
    setActionError(null);
    try {
      await revokePanelDraft(draft.id);
      setState((current) =>
        current.kind === "ready" ? { kind: "ready", drafts: current.drafts.map((d) => (d.id === draft.id ? { ...d, status: "Revoked" } : d)) } : current,
      );
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : GENERIC);
    }
  }

  return (
    <section data-testid="borradores-seccion" className="flex flex-col gap-4 border-t border-borde pt-5 min-[1024px]:rounded-xl min-[1024px]:border min-[1024px]:bg-white min-[1024px]:p-5">
      <div>
        <h2 className="font-titulo text-2xl font-bold text-azul-oscuro">Borradores del chatbot</h2>
        <p className="mt-1 text-gris">Solo el administrador. Son los borradores que el chatbot preparó y aún no se completan. No tienen datos personales.</p>
      </div>
      {actionError ? <ErrorMessage testId="borradores-error-accion">{actionError}</ErrorMessage> : null}
      <Body state={state} retry={retry} onRevoke={setRevoking} />
      {revoking ? <ConfirmRevoke draft={revoking} onCancel={() => setRevoking(null)} onConfirm={() => void revoke(revoking)} /> : null}
    </section>
  );
}

function StatusLabel({ draft }: { draft: AdminDraftDto }) {
  return <span className={`font-semibold ${isOpen(draft) ? "text-verde" : "text-gris"}`}>{STATUS_LABEL[draft.status] ?? draft.status}</span>;
}

/** «Vence mañana 9:15 a. m.», «Venció 25 dic, 11:40 a. m.»; de un anulado no se sabe la hora: solo «Anulado». */
function endText(d: AdminDraftDto): { label: string; value: string } {
  if (d.status === "Revoked") return { label: "Anulado", value: "" };
  if (isOpen(d)) return { label: "Vence", value: formatDraftMoment(d.expiresAt, "future") };
  return { label: "Venció", value: formatDraftMoment(d.expiresAt, "date") };
}

function RevokeButton({ draft, onRevoke }: { draft: AdminDraftDto; onRevoke: (draft: AdminDraftDto) => void }) {
  if (!isOpen(draft)) return null;
  return (
    <button
      type="button"
      data-testid={`borradores-anular-${draft.id}`}
      aria-label={`Anular el borrador ${typeLabel(draft)} de ${draft.conversation}`}
      onClick={() => onRevoke(draft)}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-rojo bg-white px-4 font-semibold text-rojo hover:bg-fondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul min-[768px]:w-auto"
    >
      Anular
    </button>
  );
}

function Body({ state, retry, onRevoke }: { state: State; retry: () => void; onRevoke: (draft: AdminDraftDto) => void }) {
  if (state.kind === "loading") {
    return (
      <div role="status" aria-label="Cargando" data-testid="borradores-cargando" className="flex flex-col gap-3">
        <div className="h-24 animate-pulse rounded-xl border border-borde bg-[#E3E7F0]" />
        <div className="h-24 animate-pulse rounded-xl border border-borde bg-[#E3E7F0]" />
        <span className="sr-only">Cargando…</span>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div role="alert" data-testid="borradores-error" className="flex flex-col items-start gap-1 rounded-lg border border-rojo bg-[#FDECEA] px-3.5 py-3 text-[#7A1710]">
        <span className="font-semibold">No se pudieron cargar los borradores.</span>
        <span>Revisa tu conexión e inténtalo de nuevo.</span>
        <Button testId="borradores-reintentar" variant="outline" compact onClick={retry} className="mt-2 border-rojo text-rojo hover:bg-white">
          Reintentar
        </Button>
      </div>
    );
  }

  if (state.drafts.length === 0) {
    return (
      <p data-testid="borradores-vacio" className="rounded-xl border border-borde bg-white px-4 py-7 text-center font-semibold">
        No hay borradores abiertos.
      </p>
    );
  }

  const muted = (d: AdminDraftDto) => (isOpen(d) ? "" : "text-gris");
  return (
    <ResponsiveList
      label="Borradores del chatbot"
      items={state.drafts}
      getKey={(d) => d.id}
      rowTestId={(d) => `borradores-fila-${d.id}`}
      columns={[
        { key: "type", header: "Tipo", cell: (d) => <span className={muted(d)}>{typeLabel(d)}</span> },
        { key: "summary", header: "Resumen", cell: (d) => <span className={muted(d)}>{d.summary}</span> },
        { key: "conversation", header: "Conversación", cell: (d) => <span className="font-mono text-[15px]">{d.conversation}</span> },
        { key: "created", header: "Creado", cell: (d) => formatDraftMoment(d.createdAt, "past") },
        {
          key: "ends",
          header: "Vence",
          cell: (d) => {
            const end = endText(d);
            return end.value ? `${end.label} ${end.value}` : end.label;
          },
        },
        { key: "status", header: "Estado", cell: (d) => <StatusLabel draft={d} /> },
        { key: "actions", header: <span className="sr-only">Acciones</span>, align: "right", cell: (d) => <RevokeButton draft={d} onRevoke={onRevoke} /> },
      ]}
      card={(d) => {
        const end = endText(d);
        return (
          <div className={`flex flex-col gap-1 ${muted(d)}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{typeLabel(d)}</span>
              <StatusLabel draft={d} />
            </div>
            <div className="mb-1 mt-1">{d.summary}</div>
            <div className="flex justify-between gap-3">
              <span className="text-gris">Conversación</span>
              <span className="font-mono text-[15px]">{d.conversation}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-gris">Creado</span>
              <span>{formatDraftMoment(d.createdAt, "past")}</span>
            </div>
            {end.value ? (
              <div className="flex justify-between gap-3">
                <span className="text-gris">{end.label}</span>
                <span>{end.value}</span>
              </div>
            ) : null}
            {isOpen(d) ? (
              <div className="mt-2">
                <RevokeButton draft={d} onRevoke={onRevoke} />
              </div>
            ) : null}
          </div>
        );
      }}
    />
  );
}

const SECONDARY =
  "min-h-12 flex-[1_1_150px] rounded-md border border-azul bg-white font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul";

function ConfirmRevoke({ draft, onCancel, onConfirm }: { draft: AdminDraftDto; onCancel: () => void; onConfirm: () => void }) {
  // El foco empieza en «Cancelar»: una pulsación de Enter sin querer no anula nada.
  return (
    <Dialog testId="borradores-dialogo-anular" title="¿Anular este borrador?" onClose={onCancel}>
      <p>El enlace dejará de funcionar de inmediato. El cliente verá que ya no es válido.</p>
      <p className="text-gris">
        Borrador: {draft.summary}, conversación {draft.conversation}.
      </p>
      <div className="mt-auto flex flex-wrap gap-3 min-[768px]:mt-2">
        <button
          type="button"
          data-testid="borradores-confirmar-anular"
          onClick={onConfirm}
          className="min-h-12 flex-[1_1_150px] rounded-md border border-rojo bg-rojo font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
        >
          Anular
        </button>
        <button type="button" data-autofocus data-testid="borradores-cancelar-anular" onClick={onCancel} className={SECONDARY}>
          Cancelar
        </button>
      </div>
    </Dialog>
  );
}
