import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/site/SiteShell";

// El enlace es privado (BOR-06): no se indexa, no se sigue y no manda el referer, para que el código no salga de aquí.
export const metadata: Metadata = {
  title: "Completa tu orden | FLT Technologies",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default function CompleteLayout({ children }: { children: ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
