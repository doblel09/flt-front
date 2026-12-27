"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { PageContainer } from "@/components/panel/PageContainer";
import { isCurrent, menuFor } from "@/components/panel/menu";
import { useFocusTrap } from "@/components/panel/useFocusTrap";
import { useIsDesktop } from "@/components/panel/useMediaQuery";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { roleLabel } from "@/lib/auth/areas";
import { useSession } from "@/lib/auth/SessionProvider";
import type { Role } from "@/lib/api/types";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/** Marco del panel: no muestra nada hasta comprobar la sesión; sin sesión manda a /acceso. Barra lateral desde 1024 px y menú en celular. */
export function PanelShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { status, user, message, signOut, retry } = useSession();
  const desktop = useIsDesktop();
  const [open, setOpen] = useState(false);
  // Al pasar a pantalla ancha el menú del celular se cierra (y no vuelve a abrirse al estrechar).
  if (desktop && open) setOpen(false);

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

  const content = (
    <main className="min-w-0 flex-1 p-4 min-[768px]:p-6 lg:p-8">
      <PageContainer>{children}</PageContainer>
    </main>
  );

  if (desktop)
    return (
      <div className="flex min-h-full flex-1">
        <aside data-testid="panel-barra-lateral" className="sticky top-0 flex h-screen w-60 shrink-0 flex-col overflow-y-auto bg-azul-oscuro px-3.5 py-6 text-white">
          <Link href="/panel" className={`px-3 pb-5 font-titulo text-[17px] font-extrabold ${FOCUS}`}>
            FLT Technologies
          </Link>
          <Menu role={user.role} />
          <UserBox name={user.name} role={user.role} onSignOut={() => void signOut()} />
        </aside>
        {content}
      </div>
    );

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="flex min-h-16 items-center justify-between bg-azul-oscuro py-2 pr-2 pl-4 text-white">
        <Link href="/panel" className={`font-titulo text-[17px] font-extrabold ${FOCUS}`}>
          FLT Technologies
        </Link>
        <button
          type="button"
          data-testid="panel-menu-abrir"
          aria-label="Abrir menú"
          aria-expanded={open}
          aria-controls="panel-menu"
          onClick={() => setOpen(true)}
          className={`flex size-12 items-center justify-center ${FOCUS}`}
        >
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 7H20M4 12H20M4 17H20" />
          </svg>
        </button>
      </header>
      {open ? <MobileMenu role={user.role} name={user.name} onClose={() => setOpen(false)} onSignOut={() => void signOut()} /> : null}
      {content}
    </div>
  );
}

function Menu({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Áreas del panel" className="flex flex-1 flex-col gap-1">
      {menuFor(role).map((entry) => {
        const current = isCurrent(pathname, entry.href);
        return (
          <Link
            key={entry.href}
            href={entry.href}
            data-testid={entry.testId}
            aria-current={current ? "page" : undefined}
            onClick={onNavigate}
            className={`flex min-h-12 items-center rounded-lg px-4 min-[1024px]:min-h-11 min-[1024px]:px-3 ${FOCUS} ${current ? "bg-azul font-semibold text-white" : "text-azul-claro hover:bg-white/10"}`}
          >
            {entry.label}
          </Link>
        );
      })}
    </nav>
  );
}

function UserBox({ name, role, onSignOut }: { name: string; role: Role; onSignOut: () => void }) {
  return (
    <div className="mt-4 border-t border-[#2A3C6B] px-3 pt-4">
      <p className="mb-3">
        <span data-testid="panel-usuario" className="font-semibold">{name}</span>
        <br />
        <span data-testid="panel-rol" className="text-[#C9D4F2]">{roleLabel[role]}</span>
      </p>
      <button
        type="button"
        data-testid="panel-salir"
        onClick={onSignOut}
        className={`inline-flex min-h-11 w-full items-center justify-center rounded-md border border-white font-semibold text-white hover:bg-white/10 ${FOCUS}`}
      >
        Salir
      </button>
    </div>
  );
}

/** El menú del celular: ocupa toda la pantalla, atrapa el foco y se cierra con Escape. */
function MobileMenu({ role, name, onClose, onSignOut }: { role: Role; name: string; onClose: () => void; onSignOut: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, onClose);
  return (
    <div
      ref={ref}
      id="panel-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Menú del panel"
      data-testid="panel-menu"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-azul-oscuro text-white"
    >
      <div className="flex min-h-16 items-center justify-between py-2 pr-2 pl-4">
        <Link href="/panel" onClick={onClose} className={`font-titulo text-[17px] font-extrabold ${FOCUS}`}>
          FLT Technologies
        </Link>
        <button type="button" data-testid="panel-menu-cerrar" data-autofocus aria-label="Cerrar menú" aria-expanded="true" onClick={onClose} className={`flex size-12 items-center justify-center ${FOCUS}`}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6L18 18M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="flex flex-1 flex-col px-3 pb-6 [&>nav]:text-[17px]">
        <Menu role={role} onNavigate={onClose} />
        <UserBox name={name} role={role} onSignOut={onSignOut} />
      </div>
    </div>
  );
}
