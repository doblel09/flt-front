"use client";

import { useEffect, useState } from "react";
import { getProducts } from "@/lib/api/client";
import type { ProductSummaryDto } from "@/lib/api/types";
import { ProductCard } from "./ProductCard";

/** Equipos destacados de Inicio: los primeros 3 con existencia. Sin equipos, o si falla la carga, no se dibuja nada. */
export function FeaturedProducts() {
  const [products, setProducts] = useState<ProductSummaryDto[]>([]);

  useEffect(() => {
    let alive = true;
    getProducts()
      .then((all) => {
        if (alive) setProducts(all.filter((p) => p.available).slice(0, 3));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (products.length === 0) return null;
  return (
    <section data-testid="inicio-destacados" aria-labelledby="destacados-titulo">
      <h2 id="destacados-titulo" className="font-titulo text-[28px] font-bold leading-tight md:text-[32px]">
        Equipos destacados
      </h2>
      <p className="mt-2 text-gris">Todos incluyen instalación.</p>
      <ul className="mt-6 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} prefix="inicio-destacado" showPrice={false} />
        ))}
      </ul>
    </section>
  );
}
