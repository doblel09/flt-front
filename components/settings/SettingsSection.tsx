import type { ReactNode } from "react";

/** Una sección de Ajustes (diseño panel-ajustes): título y nota a la izquierda; los campos, a la derecha. */
export function SettingsSection({ testId, title, note, children }: { testId: string; title: string; note: string; children: ReactNode }) {
  return (
    <section data-testid={testId} className="flex flex-wrap gap-x-10 gap-y-4 border-t border-borde py-7">
      <div className="min-w-52 flex-1 basis-52">
        <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">{title}</h2>
        <p className="mt-1 text-gris">{note}</p>
      </div>
      <div className="min-w-0 flex-[3] basis-80">{children}</div>
    </section>
  );
}
