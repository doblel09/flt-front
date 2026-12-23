import type { InputHTMLAttributes } from "react";
import { useId } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "data-testid" | "id"> & {
  testId: string;
  label: string;
  error?: string;
  /** Campo alto con cifras grandes y separadas, para el código de 6 dígitos. */
  code?: boolean;
};

export function Field({ testId, label, error, code = false, className = "", ...rest }: Props) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold text-azul-oscuro">
        {label}
      </label>
      <input
        {...rest}
        id={id}
        data-testid={testId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`w-full rounded-md border bg-white px-3.5 text-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul ${code ? "h-14 text-2xl tracking-[8px] tabular-nums" : "h-12"} ${error ? "border-rojo" : "border-borde-campo"} ${className}`}
      />
      {error ? (
        <p id={errorId} data-testid={`${testId}-error`} className="text-sm text-rojo">
          {error}
        </p>
      ) : null}
    </div>
  );
}
