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
      <SettingsView />
      <WarrantiesSection />
      {user?.role === "Administrator" ? (
        <div className="border-t border-borde pt-7">
          <UsersView />
        </div>
      ) : null}
    </div>
  );
}
