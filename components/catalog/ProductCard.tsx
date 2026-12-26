import Link from "next/link";
import type { ProductSummaryDto } from "@/lib/api/types";
import { money, usageLabel } from "@/lib/catalog/format";
import { CapacityLine } from "./CapacityLine";

/**
 * Tarjeta de un equipo (catálogo e Inicio) o de un electrónico (023, con `basePath="/electronicos"`).
 * `prefix` da los `data-testid`: «equipos», «inicio-destacado» o «electronicos».
 */
export function ProductCard({ product, prefix, basePath = "/equipos", linkLabel = "Ver equipo", showPrice = true }: { product: ProductSummaryDto; prefix: string; basePath?: string; linkLabel?: string; showPrice?: boolean }) {
  const href = `${basePath}/${product.id}`;
  // El electrónico muestra su marca escrita en su propia línea (TIE-10); el equipo la une al modelo.
  const subtitle = product.description || (product.usage ? product.model : [product.brandName, product.model].filter(Boolean).join(" ")) || product.categoryName;
  return (
    <li data-testid={`${prefix}-tarjeta-${product.id}`} className="flex flex-col overflow-hidden rounded-xl border border-borde bg-white">
      <div className="flex aspect-[4/3] items-center justify-center bg-azul-claro text-gris">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL temporal firmada que cambia en cada consulta
          <img src={product.imageUrl} alt={product.name} data-testid={`${prefix}-imagen-${product.id}`} className="size-full object-cover" />
        ) : (
          <span>Sin foto</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-titulo text-lg font-bold">
          <Link data-testid={`${prefix}-nombre-${product.id}`} href={href} className="text-azul underline">
            {product.name}
          </Link>
        </h3>
        {product.usage ? (
          <p data-testid={`${prefix}-estado-${product.id}`} className={`text-sm font-semibold ${product.usage === "Used" ? "text-ocre" : "text-verde"}`}>
            {usageLabel(product.usage)}
          </p>
        ) : null}
        {product.usage && product.brandName ? (
          <p data-testid={`${prefix}-marca-${product.id}`} className="text-sm font-semibold text-azul-oscuro">
            {product.brandName}
          </p>
        ) : null}
        {subtitle ? <p className="text-gris">{subtitle}</p> : null}
        <CapacityLine testId={`${prefix}-capacidad-${product.id}`} capacity={product.apartmentCapacity} />
        {product.installationIncluded ? (
          <p data-testid={`${prefix}-instalacion-${product.id}`} className="text-sm font-semibold text-verde">
            Incluye instalación
          </p>
        ) : null}
        {!product.available ? (
          <p data-testid={`${prefix}-agotado-${product.id}`} className="text-sm font-semibold text-rojo">
            Agotado
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          {showPrice ? (
            <p data-testid={`${prefix}-precio-${product.id}`} className="font-titulo text-lg font-bold text-azul-oscuro">
              {money(product.price)}
            </p>
          ) : null}
          <Link data-testid={`${prefix}-enlace-${product.id}`} href={href} className="inline-flex min-h-11 items-center font-semibold text-azul hover:text-azul-oscuro">
            {linkLabel}
          </Link>
        </div>
      </div>
    </li>
  );
}
