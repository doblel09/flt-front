import type { ReactNode } from "react";
import { SiteShell } from "@/components/site/SiteShell";

// Inicio, Nosotros, Contacto y Términos: las pantallas públicas del cliente (017).
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
