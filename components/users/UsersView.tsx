"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getUsers, setUserStatus } from "@/lib/api/client";
import type { UserListItemDto } from "@/lib/api/types";
import { roleLabel } from "@/lib/auth/areas";

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; users: UserListItemDto[] };

const HEADERS = ["Usuario", "Rol", "Estado", "Acceso"];
const ONLY_ADMIN = "Es el único administrador activo. No se puede desactivar.";
const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";

async function fetchState(): Promise<State> {
  try {
    return { kind: "ready", users: await getUsers() };
  } catch (e) {
    return { kind: "error", message: e instanceof ApiError ? e.message : GENERIC };
  }
}

/** La sección «Usuarios» de Ajustes (diseño panel-ajustes-usuarios): activar y desactivar cuentas. */
export function UsersView() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [confirming, setConfirming] = useState<UserListItemDto | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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

  async function change(user: UserListItemDto, isActive: boolean) {
    setConfirming(null);
    setNotice(null);
    setActionError(null);
    setBusyId(user.id);
    try {
      const updated = await setUserStatus(user.id, isActive);
      setState((current) =>
        current.kind === "ready" ? { kind: "ready", users: current.users.map((u) => (u.id === updated.id ? updated : u)) } : current,
      );
      setNotice(isActive ? `${user.name} ya puede entrar al panel.` : `${user.name} ya no puede entrar al panel.`);
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section data-testid="usuarios-seccion" className="flex flex-col gap-4">
      <div>
        <h2 data-testid="usuarios-titulo" className="font-titulo text-2xl font-bold text-azul-oscuro">
          Usuarios
        </h2>
        <p data-testid="usuarios-intro" className="mt-1 text-gris">
          Solo el administrador. Quien está desactivado no puede entrar al panel.
        </p>
      </div>

      {notice ? (
        <p data-testid="usuarios-aviso" role="status" className="rounded-[10px] border border-verde bg-white px-5 py-3.5 font-semibold text-verde">
          {notice}
        </p>
      ) : null}
      {actionError ? <ErrorMessage testId="usuarios-error-accion">{actionError}</ErrorMessage> : null}

      <Body state={state} busyId={busyId} retry={retry} onDeactivate={setConfirming} onActivate={(u) => void change(u, true)} />

      <Link href="/acceso/recuperar" data-testid="usuarios-cambiar-contrasena" className="self-start py-1 font-medium text-azul underline hover:text-azul-oscuro">
        Cambiar mi contraseña
      </Link>

      {confirming ? <ConfirmDeactivate user={confirming} onCancel={() => setConfirming(null)} onConfirm={() => void change(confirming, false)} /> : null}
    </section>
  );
}

type BodyProps = {
  state: State;
  busyId: string | null;
  retry: () => void;
  onDeactivate: (user: UserListItemDto) => void;
  onActivate: (user: UserListItemDto) => void;
};

function Body({ state, busyId, retry, onDeactivate, onActivate }: BodyProps) {
  if (state.kind === "loading") {
    return (
      <p data-testid="usuarios-cargando" role="status" className="text-gris">
        Cargando usuarios…
      </p>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="usuarios-error">{state.message}</ErrorMessage>
        <Button testId="usuarios-reintentar" onClick={retry}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <>
      {/* Computadora: tabla. */}
      <div className="hidden overflow-x-auto rounded-xl border border-borde bg-white md:block">
        <table data-testid="usuarios-tabla" className="w-full text-left">
          <thead>
            <tr className="border-b border-borde text-gris">
              {HEADERS.map((header) => (
                <th key={header} scope="col" className="px-6 py-4 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.users.map((user) => (
              <tr key={user.id} data-testid={`usuarios-fila-${user.id}`} className="border-b border-borde last:border-b-0">
                <th scope="row" className="px-6 py-4 text-left font-semibold text-azul-oscuro">
                  {user.name}
                  {user.isCurrent ? <span className="ml-1 font-normal text-gris">(tú)</span> : null}
                  <div className="font-normal text-gris">{user.email}</div>
                </th>
                <td className="px-6 py-4 text-azul-oscuro">{roleLabel[user.role]}</td>
                <td className="px-6 py-4">
                  <StatusLabel active={user.isActive} />
                </td>
                <td className="px-6 py-4">
                  <Action user={user} busy={busyId === user.id} onDeactivate={onDeactivate} onActivate={onActivate} prefix="usuarios" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Celular: una tarjeta por usuario. */}
      <ul className="flex flex-col gap-3 md:hidden">
        {state.users.map((user) => (
          <li key={user.id} data-testid={`usuarios-tarjeta-${user.id}`} className="flex flex-col gap-2 rounded-xl border border-borde bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="font-semibold text-azul-oscuro">
                {user.name}
                {user.isCurrent ? <span className="ml-1 font-normal text-gris">(tú)</span> : null}
              </span>
              <StatusLabel active={user.isActive} />
            </div>
            <div className="break-all text-gris">{user.email}</div>
            <div className="text-azul-oscuro">{roleLabel[user.role]}</div>
            <Action user={user} busy={busyId === user.id} onDeactivate={onDeactivate} onActivate={onActivate} prefix="usuarios-tarjeta" />
          </li>
        ))}
      </ul>
    </>
  );
}

function StatusLabel({ active }: { active: boolean }) {
  return <span className={`font-semibold ${active ? "text-verde" : "text-gris"}`}>{active ? "Activo" : "Desactivado"}</span>;
}

type ActionProps = {
  user: UserListItemDto;
  busy: boolean;
  onDeactivate: (user: UserListItemDto) => void;
  onActivate: (user: UserListItemDto) => void;
  /** La tabla y las tarjetas se dibujan las dos (una se oculta según el ancho): cada una con su prefijo de data-testid. */
  prefix: string;
};

/** El administrador no tiene botón: solo la explicación. Los demás, «Desactivar» o «Activar». */
function Action({ user, busy, onDeactivate, onActivate, prefix }: ActionProps) {
  if (user.role === "Administrator") return <span className="text-gris">{ONLY_ADMIN}</span>;

  const base = "inline-flex min-h-11 items-center justify-center self-start rounded-md border bg-white px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:cursor-not-allowed disabled:opacity-60";
  return user.isActive ? (
    <button
      type="button"
      data-testid={`${prefix}-desactivar-${user.id}`}
      aria-label={`Desactivar a ${user.name}`}
      disabled={busy}
      onClick={() => onDeactivate(user)}
      className={`${base} border-rojo text-rojo hover:bg-fondo`}
    >
      Desactivar
    </button>
  ) : (
    <button
      type="button"
      data-testid={`${prefix}-activar-${user.id}`}
      aria-label={`Activar a ${user.name}`}
      disabled={busy}
      onClick={() => onActivate(user)}
      className={`${base} border-azul text-azul hover:bg-azul-claro`}
    >
      Activar
    </button>
  );
}

function ConfirmDeactivate({ user, onCancel, onConfirm }: { user: UserListItemDto; onCancel: () => void; onConfirm: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // El foco empieza en «Cancelar»: una pulsación de Enter sin querer no desactiva a nadie.
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-azul-oscuro/55 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="usuarios-dialogo-titulo" className="w-full max-w-[440px] rounded-[10px] bg-white p-7">
        <h2 id="usuarios-dialogo-titulo" className="font-titulo text-xl font-bold text-azul-oscuro">
          ¿Desactivar a {user.name}?
        </h2>
        <p className="mt-3">Su sesión se cerrará de inmediato y no podrá entrar al panel.</p>
        <p className="mt-2 text-gris">No se borra nada de lo que registró. Puedes activarlo otra vez cuando quieras.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            data-testid="usuarios-confirmar"
            onClick={onConfirm}
            className="min-h-12 flex-[1_1_150px] rounded-md border border-rojo bg-rojo font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
          >
            Desactivar
          </button>
          <button
            ref={cancelRef}
            type="button"
            data-testid="usuarios-cancelar"
            onClick={onCancel}
            className="min-h-12 flex-[1_1_150px] rounded-md border border-azul bg-white font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
