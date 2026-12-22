import type { ReactNode } from "react";

export function MensajeError({ testId, children }: { testId: string; children: ReactNode }) {
  return (
    <div role="alert" data-testid={testId} className="rounded-lg border border-rojo bg-white px-4 py-3 text-rojo">
      {children}
    </div>
  );
}
