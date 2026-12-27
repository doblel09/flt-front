import type { ReactNode } from "react";

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col rounded-xl border border-borde bg-white p-5">
      <h2 className="mb-2 font-titulo text-lg font-semibold text-azul-oscuro">{title}</h2>
      {children}
    </section>
  );
}

export function Row({ testId, label, value }: { testId: string; label: string; value: string }) {
  return (
    <div data-testid={testId} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-borde py-2 last:border-b-0">
      <span className="text-gris">{label}</span>
      <span className="min-w-0 font-semibold text-azul-oscuro [overflow-wrap:anywhere]">{value}</span>
    </div>
  );
}
