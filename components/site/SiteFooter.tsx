"use client";

import Link from "next/link";
import { useBusiness } from "@/lib/site/business";

/** Pie del cliente: solo lo que el administrador escribió y la ciudad, nunca la dirección completa. */
export function SiteFooter() {
  const { state } = useBusiness();
  const business = state.kind === "ok" ? state.business : null;

  return (
    <footer data-testid="sitio-pie" className="bg-azul-oscuro text-white">
      <div className="mx-auto max-w-[1200px] px-6 pb-7 pt-11">
        <div className="flex flex-wrap justify-between gap-x-14 gap-y-5">
          <div className="font-titulo text-lg font-bold">{business?.name || "FLT Technologies"}</div>
          {business?.phone && <div data-testid="sitio-pie-telefono">{business.phone}</div>}
          {business?.email && <div data-testid="sitio-pie-correo">{business.email}</div>}
          {business?.city && <div data-testid="sitio-pie-ciudad">{business.city}</div>}
          <Link data-testid="sitio-pie-equipos" href="/equipos" className="underline">
            Equipos
          </Link>
          <Link data-testid="sitio-pie-electronicos" href="/electronicos" className="underline">
            Electrónicos
          </Link>
          <Link data-testid="sitio-pie-terminos" href="/terminos" className="underline">
            Términos y privacidad
          </Link>
        </div>
        {/* «Sitio creado por …» queda pendiente: falta el nombre del creador. */}
      </div>
    </footer>
  );
}
