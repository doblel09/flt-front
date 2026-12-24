import type { ReactNode } from "react";

/** Ancho máximo del contenido del panel en pantalla ancha (RSP-04). */
export function PageContainer({ children }: { children: ReactNode }) {
  return (
    <div data-testid="panel-contenido" className="mx-auto w-full max-w-[1200px]">
      {children}
    </div>
  );
}
