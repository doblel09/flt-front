"use client";

import type { ReactNode } from "react";
import type { Role } from "@/lib/api/types";
import { useSession } from "@/lib/auth/SessionProvider";

/** Muestra el contenido solo a un rol (por ejemplo, el administrador). El servidor también lo exige en cada petición. */
export function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  const { status, user } = useSession();
  if (status !== "authenticated" || !user) return null;

  if (user.role !== role) {
    return (
      <div data-testid="panel-sin-permiso" role="alert" className="rounded-lg border border-ocre bg-white px-4 py-3 text-ocre">
        No tienes permiso para ver esta página.
      </div>
    );
  }
  return <>{children}</>;
}
