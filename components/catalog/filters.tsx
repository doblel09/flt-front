"use client";

import { useEffect, useState } from "react";

const DEBOUNCE_MS = 300;

/** El valor, un instante después de que deja de cambiar (para no pedir al servidor en cada letra). */
export function useDebounced<T>(value: T): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [value]);
  return debounced;
}

export const toNumber = (text: string): number | undefined => {
  const n = Number(text.trim());
  return text.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : undefined;
};

export function Radio({ testId, name, label, checked, onChange }: { testId: string; name: string; label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="radio" name={name} data-testid={testId} checked={checked} onChange={onChange} className="size-5 accent-azul" />
      <span>{label}</span>
    </label>
  );
}

export function Check({ testId, label, checked, onChange }: { testId: string; label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" data-testid={testId} checked={checked} onChange={onChange} className="size-5 accent-azul" />
      <span>{label}</span>
    </label>
  );
}

export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1 font-semibold text-azul-oscuro">{title}</legend>
      {children}
    </fieldset>
  );
}
