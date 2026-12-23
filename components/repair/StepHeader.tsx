import type { ReactNode } from "react";

/** El encabezado de los pasos: «Volver», «Paso N de 4» y la barra de avance. */
export function StepHeader({ testId, step, back }: { testId: string; step: 1 | 2 | 3 | 4; back: ReactNode }) {
  return (
    <header className="-mx-5 border-b border-borde bg-white">
      <div className="flex items-center justify-between px-5 py-3">
        {back}
        <span data-testid={`${testId}-paso`} className="text-gris">
          Paso {step} de 4
        </span>
      </div>
      <div className="h-1 bg-borde" aria-hidden="true">
        <div className="h-full bg-azul" style={{ width: `${step * 25}%` }} />
      </div>
    </header>
  );
}
