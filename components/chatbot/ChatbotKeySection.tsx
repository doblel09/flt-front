"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Dialog } from "@/components/panel/Dialog";
import { useFocusTrap } from "@/components/panel/useFocusTrap";
import { ResponsiveList } from "@/components/panel/ResponsiveList";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, createApiKey, getApiKeys, revokeApiKey } from "@/lib/api/client";
import type { ApiKeyDto } from "@/lib/api/types";
import { formatLastAttempt } from "@/lib/emails/format";
import { formatShortDate } from "./format";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; keys: ApiKeyDto[] };

const MAX_ACTIVE = 2;
const COPIED_MS = 4000;
const NAME_MAX = 50;
const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const NAME_REQUIRED = "Escribe el nombre de la clave.";
const LIMIT_TEXT = "Ya hay 2 claves activas. Anula una para crear otra.";

async function fetchState(): Promise<State> {
  try {
    return { kind: "ready", keys: await getApiKeys() };
  } catch {
    return { kind: "error" };
  }
}

/**
 * La clave del chatbot en Ajustes (027, solo administrador; diseños ajustes-clave-chatbot-*): lista, crear, ver la clave
 * una sola vez y anular. La clave completa solo vive en el estado de este componente mientras el diálogo «Clave creada»
 * está abierto: no se guarda en el navegador ni en la dirección.
 */
export function ChatbotKeySection() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [creating, setCreating] = useState(false);
  const [secret, setSecret] = useState<{ name: string; value: string } | null>(null);
  const [revoking, setRevoking] = useState<ApiKeyDto | null>(null);
  const [serverLimit, setServerLimit] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const limitId = useId();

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

  const keys = state.kind === "ready" ? state.keys : [];
  const limitReached = serverLimit || keys.filter((k) => k.isActive).length >= MAX_ACTIVE;

  async function revoke(key: ApiKeyDto) {
    setRevoking(null);
    setActionError(null);
    try {
      await revokeApiKey(key.id);
      const now = new Date().toISOString();
      setState((current) =>
        current.kind === "ready" ? { kind: "ready", keys: current.keys.map((k) => (k.id === key.id ? { ...k, isActive: false, revokedAtUtc: now } : k)) } : current,
      );
      setServerLimit(false);
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : GENERIC);
    }
  }

  const createButton = (
    <Button
      testId="clave-crear"
      disabled={limitReached}
      aria-describedby={limitReached ? limitId : undefined}
      onClick={() => setCreating(true)}
      className="w-full min-[1024px]:w-auto"
    >
      Crear clave
    </Button>
  );

  return (
    <section data-testid="clave-seccion" className="flex flex-col gap-4 border-t border-borde pt-5 min-[1024px]:rounded-xl min-[1024px]:border min-[1024px]:bg-white min-[1024px]:p-5">
      <div className="flex flex-col gap-4 min-[768px]:flex-row min-[768px]:items-start min-[768px]:justify-between">
        <div>
          <h2 className="font-titulo text-2xl font-bold text-azul-oscuro">Clave del chatbot</h2>
          <p className="mt-1 text-gris">Solo el administrador. Es la clave que usa n8n para hablar con el sistema. El chatbot nunca entra al panel.</p>
        </div>
        {state.kind === "ready" && keys.length > 0 ? <div className="flex flex-col gap-3 min-[768px]:shrink-0">{createButton}</div> : null}
      </div>

      {limitReached && state.kind === "ready" ? (
        <p id={limitId} data-testid="clave-limite" role="status" className="flex gap-2.5 rounded-lg border border-ocre bg-[#FFF4DD] px-3.5 py-3 text-[15px] text-[#5C3700]">
          <span aria-hidden="true">⚠</span>
          <span>{LIMIT_TEXT}</span>
        </p>
      ) : null}
      {actionError ? <ErrorMessage testId="clave-error-accion">{actionError}</ErrorMessage> : null}

      <Body state={state} retry={retry} onRevoke={setRevoking} emptyAction={createButton} />

      {creating ? (
        <CreateDialog
          onClose={() => setCreating(false)}
          onLimit={() => {
            setServerLimit(true);
            setCreating(false);
          }}
          onCreated={(created) => {
            const { secret: value, ...key } = created;
            setState((current) => (current.kind === "ready" ? { kind: "ready", keys: [key, ...current.keys] } : current));
            setCreating(false);
            setSecret({ name: key.name, value });
          }}
        />
      ) : null}
      {secret ? <SecretDialog name={secret.name} value={secret.value} onDone={() => setSecret(null)} /> : null}
      {revoking ? <ConfirmRevoke keyName={revoking.name} onCancel={() => setRevoking(null)} onConfirm={() => void revoke(revoking)} /> : null}
    </section>
  );
}

function StatusLabel({ active }: { active: boolean }) {
  return <span className={`font-semibold ${active ? "text-verde" : "text-gris"}`}>{active ? "Activa" : "Anulada"}</span>;
}

const lastUse = (k: ApiKeyDto) => (k.lastUsedAtUtc ? formatLastAttempt(k.lastUsedAtUtc) : "Nunca usada");

function RevokeButton({ keyItem, onRevoke }: { keyItem: ApiKeyDto; onRevoke: (key: ApiKeyDto) => void }) {
  if (!keyItem.isActive) return null;
  return (
    <button
      type="button"
      data-testid={`clave-anular-${keyItem.id}`}
      aria-label={`Anular la clave ${keyItem.name}`}
      onClick={() => onRevoke(keyItem)}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-rojo bg-white px-4 font-semibold text-rojo hover:bg-fondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul min-[768px]:w-auto"
    >
      Anular
    </button>
  );
}

function Body({ state, retry, onRevoke, emptyAction }: { state: State; retry: () => void; onRevoke: (key: ApiKeyDto) => void; emptyAction: ReactNode }) {
  if (state.kind === "loading") {
    return (
      <div role="status" aria-label="Cargando" data-testid="clave-cargando" className="flex flex-col gap-3">
        <div className="h-12 animate-pulse rounded-md bg-[#E3E7F0]" />
        <div className="h-24 animate-pulse rounded-xl border border-borde bg-[#E3E7F0]" />
        <span className="sr-only">Cargando…</span>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div role="alert" data-testid="clave-error" className="flex flex-col items-start gap-1 rounded-lg border border-rojo bg-[#FDECEA] px-3.5 py-3 text-[#7A1710]">
        <span className="font-semibold">No se pudieron cargar las claves.</span>
        <span>Revisa tu conexión e inténtalo de nuevo.</span>
        <Button testId="clave-reintentar" variant="outline" compact onClick={retry} className="mt-2 border-rojo text-rojo hover:bg-white">
          Reintentar
        </Button>
      </div>
    );
  }

  if (state.keys.length === 0) {
    return (
      <div data-testid="clave-vacio" className="flex flex-col items-center gap-4 rounded-xl border border-borde bg-white px-4 py-7 text-center">
        <p className="font-semibold">Aún no hay una clave.</p>
        <div className="w-full min-[1024px]:w-auto">{emptyAction}</div>
      </div>
    );
  }

  const muted = (k: ApiKeyDto) => (k.isActive ? "" : "text-gris");
  return (
    <ResponsiveList
      label="Claves del chatbot"
      items={state.keys}
      getKey={(k) => k.id}
      rowTestId={(k) => `clave-fila-${k.id}`}
      columns={[
        { key: "name", header: "Nombre de la clave", cell: (k) => <span className={muted(k)}>{k.name}</span> },
        { key: "prefix", header: "Inicio", cell: (k) => <span className="font-mono text-[15px]">{k.prefix}…</span> },
        { key: "created", header: "Creada", cell: (k) => formatShortDate(k.createdAtUtc) },
        { key: "lastUse", header: "Último uso", cell: lastUse },
        { key: "status", header: "Estado", cell: (k) => <StatusLabel active={k.isActive} /> },
        { key: "actions", header: <span className="sr-only">Acciones</span>, align: "right", cell: (k) => <RevokeButton keyItem={k} onRevoke={onRevoke} /> },
      ]}
      card={(k) => (
        <div className={`flex flex-col gap-1 ${muted(k)}`}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">{k.name}</span>
            <StatusLabel active={k.isActive} />
          </div>
          <div className="my-1 font-mono text-[15px]">{k.prefix}…</div>
          <div className="flex justify-between gap-3">
            <span className="text-gris">Creada</span>
            <span>{formatShortDate(k.createdAtUtc)}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-gris">Último uso</span>
            <span>{lastUse(k)}</span>
          </div>
          {k.isActive ? (
            <div className="mt-2">
              <RevokeButton keyItem={k} onRevoke={onRevoke} />
            </div>
          ) : null}
        </div>
      )}
    />
  );
}

const SECONDARY =
  "min-h-12 flex-[1_1_150px] rounded-md border border-azul bg-white font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul";

function CreateDialog({ onClose, onCreated, onLimit }: { onClose: () => void; onCreated: (created: Awaited<ReturnType<typeof createApiKey>>) => void; onLimit: () => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const clean = name.trim();
    if (!clean) {
      setError(NAME_REQUIRED);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      onCreated(await createApiKey(clean));
    } catch (e) {
      setBusy(false);
      if (e instanceof ApiError && e.code === "CLAVES_ACTIVAS_MAXIMAS") onLimit();
      else setError(e instanceof ApiError && e.code === "CLAVE_NOMBRE_INVALIDO" ? NAME_REQUIRED : e instanceof ApiError ? e.message : GENERIC);
    }
  }

  return (
    <Dialog testId="clave-dialogo-crear" title="Crear clave" onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void submit();
        }}
        className="flex flex-col gap-4"
      >
        <Field
          testId="clave-nombre"
          label="Nombre de la clave"
          maxLength={NAME_MAX}
          placeholder="Ej.: n8n respaldo"
          help="Hasta 50 letras. Sirve para reconocerla en la lista."
          error={error ?? undefined}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <div className="flex flex-wrap gap-3">
          <Button testId="clave-guardar" loading={busy} onClick={() => void submit()} className="flex-[1_1_150px]">
            Crear clave
          </Button>
          <button type="button" data-testid="clave-cancelar" onClick={onClose} className={SECONDARY}>
            Cancelar
          </button>
        </div>
      </form>
    </Dialog>
  );
}

type Copy = "idle" | "copied" | "failed";

const HIDDEN_SECRET = "•".repeat(40);
const ACTION =
  "flex min-h-12 flex-1 items-center justify-center rounded-md border bg-white font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul";

/**
 * La clave completa, una sola vez. Nace oculta (los puntos son un texto aparte: la clave real no está en el DOM) y cerrar
 * pide confirmación; solo al confirmar el componente que la guarda la suelta.
 */
function SecretDialog({ name, value, onDone }: { name: string; value: string; onDone: () => void }) {
  const [copy, setCopy] = useState<Copy>("idle");
  const [revealed, setRevealed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const box = useRef<HTMLDivElement>(null);
  // El Escape del diálogo de abajo se ignora mientras la confirmación está abierta (ella lo atiende).
  const confirmingRef = useRef(false);
  useEffect(() => {
    confirmingRef.current = confirming;
  }, [confirming]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const selectSecret = () => {
    const el = box.current;
    if (!el) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  // Si no se pudo copiar, la clave se muestra y se selecciona para copiarla a mano.
  useEffect(() => {
    if (copy === "failed" && revealed) selectSecret();
  }, [copy, revealed]);

  const onCopy = async () => {
    if (timer.current) clearTimeout(timer.current);
    try {
      if (!navigator.clipboard) throw new Error("sin portapapeles");
      await navigator.clipboard.writeText(value);
      setCopy("copied");
      timer.current = setTimeout(() => setCopy("idle"), COPIED_MS);
    } catch {
      setCopy("failed");
      setRevealed(true);
    }
  };

  const tryClose = () => {
    if (!confirmingRef.current) setConfirming(true);
  };

  const copied = copy === "copied";
  return (
    <>
      <Dialog testId="clave-dialogo-secreto" title="Clave creada" onClose={tryClose} onBackdropClick={tryClose}>
        <p role="note" className="flex gap-2.5 rounded-lg border border-ocre bg-[#FFF4DD] px-3.5 py-3 text-[15px] text-[#5C3700]">
          <span aria-hidden="true">⚠</span>
          <span>No se vuelve a mostrar. Guárdala en las credenciales de n8n.</span>
        </p>
        <div>
          <p className="mb-1.5 font-semibold">Clave del chatbot: {name}</p>
          <div
            ref={box}
            tabIndex={0}
            data-testid="clave-secreto"
            {...(revealed ? {} : { role: "img", "aria-label": "Clave oculta" })}
            onClick={revealed ? selectSecret : undefined}
            className={`rounded-lg border border-borde-campo bg-fondo p-3.5 font-mono text-[15px] break-all text-azul-oscuro ${revealed ? "select-all" : ""}`}
          >
            {revealed ? value : HIDDEN_SECRET}
          </div>
          <div className="mt-3 flex gap-2.5">
            <button
              type="button"
              data-testid="clave-ver"
              aria-pressed={revealed}
              onClick={() => setRevealed((current) => !current)}
              className={`${ACTION} border-azul text-azul hover:bg-azul-claro`}
            >
              {revealed ? "Ocultar clave" : "Ver clave"}
            </button>
            <button
              type="button"
              data-testid="clave-copiar"
              onClick={() => void onCopy()}
              className={`${ACTION} ${copied ? "border-verde text-verde" : "border-azul text-azul hover:bg-azul-claro"}`}
            >
              {copied ? "Copiada" : "Copiar"}
            </button>
          </div>
          {copied ? (
            <p role="status" data-testid="clave-copiada" className="mt-3 flex gap-2.5 rounded-lg border border-verde bg-[#E6F4EC] px-3.5 py-3 text-[15px] text-[#0F4A2E]">
              <span aria-hidden="true">✓</span>
              <span>Clave copiada. Este aviso se quita a los 4 segundos.</span>
            </p>
          ) : null}
          {copy === "failed" ? (
            <p role="alert" data-testid="clave-copiar-error" className="mt-3 flex gap-2.5 rounded-lg border border-rojo bg-[#FDECEA] px-3.5 py-3 text-[15px] text-[#7A1710]">
              <span aria-hidden="true">!</span>
              <span>No se pudo copiar. Selecciona el texto y cópialo.</span>
            </p>
          ) : null}
        </div>
        <div className="mt-auto min-[768px]:mt-2">
          <Button testId="clave-listo" onClick={tryClose} className="w-full">
            Listo
          </Button>
        </div>
      </Dialog>
      {confirming ? <ConfirmClose onBack={() => setConfirming(false)} onConfirm={onDone} /> : null}
    </>
  );
}

/** «¿Cerrar sin guardar la clave?»: tarjeta centrada sobre el diálogo de la clave. El foco empieza en «Volver». */
function ConfirmClose({ onBack, onConfirm }: { onBack: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(ref, onBack);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-azul-oscuro/45 p-5">
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="clave-dialogo-cerrar"
        tabIndex={-1}
        className="w-full max-w-[440px] rounded-[10px] bg-white p-6 shadow-[0_8px_28px_rgba(4,20,60,0.35)] min-[768px]:p-7"
      >
        <h2 id={titleId} className="font-titulo text-xl font-bold text-azul-oscuro">
          ¿Cerrar sin guardar la clave?
        </h2>
        <p className="mt-3">Si cierras, no podrás volver a ver la clave. ¿Cerrar?</p>
        <div className="mt-6 flex flex-col gap-2.5 min-[768px]:flex-row">
          <button type="button" data-autofocus data-testid="clave-cerrar-volver" onClick={onBack} className="min-h-12 rounded-md border border-azul bg-white font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul min-[768px]:flex-1">
            Volver
          </button>
          <button
            type="button"
            data-testid="clave-cerrar-confirmar"
            onClick={onConfirm}
            className="min-h-12 rounded-md border border-rojo bg-rojo font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul min-[768px]:flex-1"
          >
            Cerrar de todos modos
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmRevoke({ keyName, onCancel, onConfirm }: { keyName: string; onCancel: () => void; onConfirm: () => void }) {
  // El foco empieza en «Cancelar»: una pulsación de Enter sin querer no anula nada.
  return (
    <Dialog testId="clave-dialogo-anular" title={`¿Anular la clave ${keyName}?`} onClose={onCancel}>
      <p>El chatbot dejará de funcionar con esta clave de inmediato.</p>
      <p className="text-gris">La clave no se puede volver a activar. Queda en la lista como Anulada.</p>
      <div className="mt-auto flex flex-wrap gap-3 min-[768px]:mt-2">
        <button
          type="button"
          data-testid="clave-confirmar-anular"
          onClick={onConfirm}
          className="min-h-12 flex-[1_1_150px] rounded-md border border-rojo bg-rojo font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
        >
          Anular
        </button>
        <button type="button" data-autofocus data-testid="clave-cancelar-anular" onClick={onCancel} className={SECONDARY}>
          Cancelar
        </button>
      </div>
    </Dialog>
  );
}
