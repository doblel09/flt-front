import type { ButtonHTMLAttributes } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "data-testid"> & { testId: string };

/** Una acción que se ve como enlace (por ejemplo «Volver»). */
export function LinkButton({ testId, className = "", children, ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      data-testid={testId}
      className={`self-start py-1 font-medium text-azul underline hover:text-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul ${className}`}
    >
      {children}
    </button>
  );
}
