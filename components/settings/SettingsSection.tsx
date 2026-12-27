import type { ReactNode } from "react";

/** Una sección de Ajustes (diseño panel-ajustes-celular y -escritorio): una tarjeta con título y nota arriba y los campos debajo. */
export function SettingsSection({ testId, title, note, children }: { testId: string; title: string; note: string; children: ReactNode }) {
  return (
    <section data-testid={testId} className="mb-6 flex break-inside-avoid flex-col gap-4 rounded-xl border border-borde bg-white p-5">
      <div>
        <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">{title}</h2>
        <p className="mt-1 text-gris">{note}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
