"use client";

import type { ReactNode } from "react";
import { canAccess } from "@/lib/auth/areas";
import type { Area } from "@/lib/auth/areas";
import { useSession } from "@/lib/auth/SessionProvider";

/** Muestra el área solo a los roles que tienen acceso. El servidor también lo exige en cada petición. */
export function AreaGate({ area, children }: { area: Area; children: ReactNode }) {
  const { status, user } = useSession();
  if (status !== "authenticated" || !user) return null;

  if (!canAccess(user.role, area)) {
    return (
      <div data-testid="panel-sin-permiso" role="alert" className="rounded-lg border border-ocre bg-white px-4 py-3 text-ocre">
        No tienes permiso para ver esta área.
      </div>
    );
  }
  return <>{children}</>;
}
