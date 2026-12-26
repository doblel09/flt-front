import { useId } from "react";

/**
 * Número opcional de 1 a 999 (028.7): «Capacidad (apartamentos)» en el producto y «Cantidad de apartamentos» en la reparación.
 * `tag` es la etiqueta «Del chat» cuando el valor viene prellenado del chat. Los `data-testid` salen de `testId`.
 */
export function ApartmentsField({ testId, label, help, value, error, tag, placeholder, onChange }: {
  testId: string;
  label: string;
  help: string;
  value: string;
  error?: string;
  tag?: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  return (
    <div data-testid={`${testId}-campo`} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="font-semibold text-azul-oscuro">
          {label} <span className="font-normal text-gris">(opcional)</span>
        </label>
        {tag ? (
          <span data-testid={`${testId}-chat`} className="rounded-full bg-azul-claro px-3 py-1 text-sm font-semibold text-azul">
            {tag}
          </span>
        ) : null}
      </div>
      <input
        id={id}
        data-testid={testId}
        type="number"
        inputMode="numeric"
        min={1}
        max={999}
        step={1}
        placeholder={placeholder}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={[helpId, error ? errorId : null].filter(Boolean).join(" ")}
        onChange={(e) => onChange(e.target.value)}
        className={`h-12 w-full rounded-md border bg-white px-3.5 text-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul ${error ? "border-rojo" : "border-borde-campo"}`}
      />
      {error ? (
        <p id={errorId} data-testid={`${testId}-error`} className="text-sm text-rojo">
          {error}
        </p>
      ) : null}
      <p id={helpId} data-testid={`${testId}-ayuda`} className="text-sm text-gris">
        {help}
      </p>
    </div>
  );
}
