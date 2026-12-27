import type { ReactNode } from "react";
import { PanelShell } from "@/components/auth/PanelShell";
import { SessionProvider } from "@/lib/auth/SessionProvider";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <PanelShell>{children}</PanelShell>
    </SessionProvider>
  );
}
