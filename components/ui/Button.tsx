import type { ButtonHTMLAttributes } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "data-testid"> & {
  testId: string;
  loading?: boolean;
  /** "outline": fondo blanco y borde azul (acciones secundarias). */
  variant?: "primary" | "outline";
  /** Más bajo, para barras y encabezados. */
  compact?: boolean;
};

const VARIANTS = {
  primary: "border-azul bg-azul text-white hover:bg-azul-oscuro",
  outline: "border-azul bg-white text-azul hover:bg-azul-claro",
};

export function Button({ testId, loading = false, variant = "primary", compact = false, disabled, className = "", children, ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      data-testid={testId}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center rounded-md border font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:cursor-not-allowed disabled:opacity-60 ${compact ? "min-h-11 px-3 py-1 min-[768px]:min-h-9" : "min-h-[52px] px-5 py-2"} ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
