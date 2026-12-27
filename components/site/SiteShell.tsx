import { Suspense, type ReactNode } from "react";
import { BusinessProvider } from "@/lib/site/business";
import { WhatsAppSubjectProvider } from "@/lib/site/subject";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { WhatsAppButton } from "./WhatsAppButton";

/** Encabezado, pie y botón de WhatsApp de todas las pantallas del cliente. Nunca el panel ni el acceso. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <BusinessProvider>
      <WhatsAppSubjectProvider>
      <SiteHeader />
      <div className="flex flex-1 flex-col">{children}</div>
      <SiteFooter />
      {/* usePathname pide Suspense para poder prerenderizar las rutas dinámicas. */}
      <Suspense>
        <WhatsAppButton />
      </Suspense>
      </WhatsAppSubjectProvider>
    </BusinessProvider>
  );
}
