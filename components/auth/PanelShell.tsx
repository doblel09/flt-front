"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { areasFor, canAccess, roleLabel } from "@/lib/auth/areas";
import type { Area } from "@/lib/auth/areas";
import { useSession } from "@/lib/auth/SessionProvider";

const MENU: Record<Area, { href: string; label: string; testId: string }> = {
  intercom: { href: "/panel/intercomunicacion", label: "Intercomunicación", testId: "panel-menu-intercomunicacion" },
  electronics: { href: "/panel/electronicos", label: "Electrónicos", testId: "panel-menu-electronicos" },
};

/** Marco del panel: no muestra nada hasta comprobar la sesión; sin sesión manda a /acceso. */
export function PanelShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { status, user, message, signOut, retry } = useSession();

  useEffect(() => {
    if (status === "anonymous") router.replace("/acceso");
  }, [status, router]);

  if (status === "error") {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-start gap-4 p-6">
        <ErrorMessage testId="panel-error">{message}</ErrorMessage>
        <Button testId="panel-reintentar" onClick={retry}>
          Reintentar
        </Button>
      </div>
    );
  }

  if (status !== "authenticated" || !user) {
    return (
      <p data-testid="panel-cargando" role="status" className="p-6 text-gris">
        Comprobando tu sesión…
      </p>
    );
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-borde bg-white px-4 py-3">
        <p className="font-titulo text-lg font-bold text-azul-oscuro">FLT Technologies</p>
        <div className="flex items-center gap-3 text-sm">
          <p className="text-gris">
            <span data-testid="panel-usuario" className="font-semibold text-azul-oscuro">{user.name}</span>
            {" · "}
            <span data-testid="panel-rol">{roleLabel[user.role]}</span>
          </p>
          <Button testId="panel-salir" variant="outline" compact onClick={() => void signOut()}>
            Salir
          </Button>
        </div>
      </header>
      <nav aria-label="Áreas del panel" className="flex gap-2 overflow-x-auto border-b border-borde bg-white px-4 py-2">
        {areasFor(user.role).map((area) => (
          <Link
            key={area}
            href={MENU[area].href}
            data-testid={MENU[area].testId}
            className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-azul-oscuro hover:bg-fondo focus-visible:outline-2 focus-visible:outline-azul"
          >
            {MENU[area].label}
          </Link>
        ))}
        {canAccess(user.role, "intercom") ? (
          <Link
            href="/panel/ordenes"
            data-testid="panel-menu-ordenes"
            className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-azul-oscuro hover:bg-fondo focus-visible:outline-2 focus-visible:outline-azul"
          >
            Órdenes
          </Link>
        ) : null}
        {areasFor(user.role).length > 0 ? (
          <Link
            href="/panel/facturas"
            data-testid="panel-menu-facturas"
            className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-azul-oscuro hover:bg-fondo focus-visible:outline-2 focus-visible:outline-azul"
          >
            Facturas
          </Link>
        ) : null}
        {areasFor(user.role).length > 0 ? (
          <Link
            href="/panel/catalogo"
            data-testid="panel-menu-catalogo"
            className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-azul-oscuro hover:bg-fondo focus-visible:outline-2 focus-visible:outline-azul"
          >
            Catálogo
          </Link>
        ) : null}
        {areasFor(user.role).length > 0 ? (
          <Link
            href="/panel/agenda"
            data-testid="panel-menu-agenda"
            className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-azul-oscuro hover:bg-fondo focus-visible:outline-2 focus-visible:outline-azul"
          >
            Agenda
          </Link>
        ) : null}
        {areasFor(user.role).length > 0 ? (
          <Link
            href="/panel/disponibilidad"
            data-testid="panel-menu-disponibilidad"
            className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-azul-oscuro hover:bg-fondo focus-visible:outline-2 focus-visible:outline-azul"
          >
            Disponibilidad
          </Link>
        ) : null}
        {user.role === "Administrator" ? (
          <Link
            href="/panel/puntos-recogida"
            data-testid="panel-menu-puntos-recogida"
            className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-azul-oscuro hover:bg-fondo focus-visible:outline-2 focus-visible:outline-azul"
          >
            Puntos de recogida
          </Link>
        ) : null}
        {canAccess(user.role, "intercom") ? (
          <Link
            href="/panel/ajustes"
            data-testid="panel-menu-ajustes"
            className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-azul-oscuro hover:bg-fondo focus-visible:outline-2 focus-visible:outline-azul"
          >
            Ajustes
          </Link>
        ) : null}
      </nav>
      <main className="mx-auto w-full max-w-3xl flex-1 p-4">{children}</main>
    </div>
  );
}
