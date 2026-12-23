import type { InputHTMLAttributes } from "react";
import { useId } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "data-testid" | "id"> & {
  testId: string;
  label: string;
  error?: string;
};

export function Field({ testId, label, error, className = "", ...rest }: Props) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-azul-oscuro">
        {label}
      </label>
      <input
        {...rest}
        id={id}
        data-testid={testId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`min-h-11 rounded-lg border bg-white px-3 py-2 text-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul ${error ? "border-rojo" : "border-borde"} ${className}`}
      />
      {error ? (
        <p id={errorId} data-testid={`${testId}-error`} className="text-sm text-rojo">
          {error}
        </p>
      ) : null}
    </div>
  );
}
