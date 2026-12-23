import type { ReactNode } from "react";
import { RepairDraftProvider } from "@/lib/repair/draft";

// Los 4 pasos comparten lo que el cliente va llenando.
export default function RepairLayout({ children }: { children: ReactNode }) {
  return <RepairDraftProvider>{children}</RepairDraftProvider>;
}
