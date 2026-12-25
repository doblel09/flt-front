"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useIsWide } from "./useMediaQuery";

export type ListColumn<T> = {
  key: string;
  /** Un texto, o un `<span className="sr-only">` para una columna sin encabezado visible. */
  header: ReactNode;
  /** «right» alinea cifras a la derecha. */
  align?: "right";
  /** Clases extra de la columna (p. ej. `hidden min-[1024px]:table-cell` para ocultarla en tableta). */
  className?: string;
  cell: (item: T) => ReactNode;
};

type Props<T> = {
  /** Nombre accesible de la lista o de la tabla. */
  label: string;
  items: T[];
  getKey: (item: T) => string;
  /** Sin `href` las filas no son enlaces: el contenido trae sus propios enlaces y botones. */
  href?: (item: T) => string;
  /** `data-testid` de cada fila (con `href`, en tarjetas es el enlace; en la tabla, la fila). */
  rowTestId: (item: T) => string;
  /** Si la tarjeta lleva otro `data-testid` que la fila de la tabla. */
  cardTestId?: (item: T) => string;
  tableTestId?: string;
  columns: ListColumn<T>[];
  /** Contenido de la tarjeta de celular. */
  card: (item: T) => ReactNode;
};

/**
 * Lista del panel (RSP-03): tarjetas hasta 767 px y tabla desde 768 px, con los mismos datos.
 * Solo se dibuja una vista, para que cada `data-testid` salga una vez.
 */
export function ResponsiveList<T>({ label, items, getKey, href, rowTestId, cardTestId, tableTestId, columns, card }: Props<T>) {
  const wide = useIsWide();

  if (!wide)
    return (
      <ul aria-label={label} className="flex flex-col gap-3">
        {items.map((item) => (
          href ? (
            <li key={getKey(item)}>
              <Link
                href={href(item)}
                data-testid={rowTestId(item)}
                className="block rounded-xl border border-borde bg-white p-4 hover:border-azul focus-visible:outline-2 focus-visible:outline-azul"
              >
                {card(item)}
              </Link>
            </li>
          ) : (
            <li key={getKey(item)} data-testid={(cardTestId ?? rowTestId)(item)} className="rounded-xl border border-borde bg-white p-4">
              {card(item)}
            </li>
          )
        ))}
      </ul>
    );

  return (
    <div className="overflow-x-auto rounded-xl border border-borde bg-white">
      <table aria-label={label} data-testid={tableTestId} className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-borde">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`px-3 py-3 min-[1024px]:px-4 text-sm font-semibold text-gris ${c.align === "right" ? "text-right" : ""} ${c.className ?? ""}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={getKey(item)} data-testid={rowTestId(item)} className="relative border-b border-borde last:border-b-0 hover:bg-fondo">
              {columns.map((c, i) =>
                i === 0 && href ? (
                  <th key={c.key} scope="row" className="px-3 py-3 min-[1024px]:px-4 font-semibold">
                    {/* El enlace cubre toda la fila: se puede pulsar en cualquier parte y el teclado llega a él. */}
                    <Link href={href(item)} className="text-azul after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-azul">
                      {c.cell(item)}
                    </Link>
                  </th>
                ) : i === 0 ? (
                  <th key={c.key} scope="row" className="px-3 py-3 min-[1024px]:px-4 font-semibold text-azul-oscuro">
                    {c.cell(item)}
                  </th>
                ) : (
                  <td key={c.key} className={`px-3 py-3 min-[1024px]:px-4 ${c.align === "right" ? "text-right" : ""} ${c.className ?? ""}`}>
                    {c.cell(item)}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
