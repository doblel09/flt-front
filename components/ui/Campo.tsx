import type { InputHTMLAttributes } from "react";
import { useId } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "data-testid" | "id"> & {
  testId: string;
  etiqueta: string;
  error?: string;
};

export function Campo({ testId, etiqueta, error, className = "", ...resto }: Props) {
  const id = useId();
  const idError = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-azul-oscuro">
        {etiqueta}
      </label>
      <input
        {...resto}
        id={id}
        data-testid={testId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        className={`min-h-11 rounded-lg border bg-white px-3 py-2 text-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul ${error ? "border-rojo" : "border-borde"} ${className}`}
      />
      {error ? (
        <p id={idError} data-testid={`${testId}-error`} className="text-sm text-rojo">
          {error}
        </p>
      ) : null}
    </div>
  );
}
