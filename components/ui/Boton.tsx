import type { ButtonHTMLAttributes } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "data-testid"> & {
  testId: string;
  cargando?: boolean;
};

export function Boton({ testId, cargando = false, disabled, className = "", children, ...resto }: Props) {
  return (
    <button
      type="button"
      {...resto}
      data-testid={testId}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={`inline-flex min-h-11 items-center justify-center rounded-lg bg-azul px-5 py-2 font-semibold text-white transition hover:bg-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {children}
    </button>
  );
}
