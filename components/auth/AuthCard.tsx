import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";

/** La tarjeta de las pantallas de acceso: logo, título y contenido (docs/diseno/html/acceso*.html). */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="flex w-full max-w-[400px] flex-col gap-5 rounded-[10px] border border-borde bg-white p-9">
        <Logo />
        <h1 data-testid="acceso-titulo" className="font-titulo text-[26px] leading-tight font-bold">
          {title}
        </h1>
        {children}
      </div>
    </main>
  );
}
