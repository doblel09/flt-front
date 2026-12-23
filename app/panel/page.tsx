"use client";

import { useSession } from "@/lib/auth/SessionProvider";

export default function PanelHome() {
  const { user } = useSession();
  return (
    <section className="flex flex-col gap-2">
      <h1 data-testid="panel-bienvenida" className="font-titulo text-2xl font-bold text-azul-oscuro">
        Hola, {user?.name}
      </h1>
      <p className="text-gris">Elige un área en el menú para empezar.</p>
    </section>
  );
}
