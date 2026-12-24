"use client";

import { WarrantiesSection } from "@/components/invoices/WarrantiesSection";
import { UsersView } from "@/components/users/UsersView";
import { useSession } from "@/lib/auth/SessionProvider";
import { SettingsView } from "./SettingsView";

/** Ajustes: las secciones del negocio y, solo para el administrador, Usuarios (005). */
export function SettingsPageContent() {
  const { user } = useSession();
  return (
    <div className="flex flex-col gap-4">
      <h1 data-testid="ajustes-titulo" className="font-titulo text-3xl font-bold text-azul-oscuro">
        Ajustes
      </h1>
      {/* Dos columnas desde 1024 px (RSP-04). */}
      <div data-testid="ajustes-columnas" className="lg:columns-2 lg:gap-6">
        <SettingsView />
        <WarrantiesSection />
      </div>
      {user?.role === "Administrator" ? (
        <div>
          <UsersView />
        </div>
      ) : null}
    </div>
  );
}
