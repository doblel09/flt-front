"use client";

import { DraftsSection } from "@/components/chatbot/DraftsSection";
import { ChatbotKeySection } from "@/components/chatbot/ChatbotKeySection";
import { WarrantiesSection } from "@/components/invoices/WarrantiesSection";
import { UsersView } from "@/components/users/UsersView";
import { useSession } from "@/lib/auth/SessionProvider";
import { SettingsView } from "./SettingsView";

/** Ajustes: las secciones del negocio y, solo para el administrador, Usuarios (005) y la clave del chatbot (027). */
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
          <div className="mt-6">
            <ChatbotKeySection />
          </div>
          <div className="mt-6">
            <DraftsSection />
          </div>
        </div>
      ) : null}
    </div>
  );
}
