"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getProducts, getPublicBrands } from "@/lib/api/client";
import type { ElectronicsCategory, ProductFilters, ProductSummaryDto, ProductUsage, PublicBrandDto } from "@/lib/api/types";
import { ELECTRONICS_CATEGORIES, USAGES } from "@/lib/catalog/format";
import { Check, Group, Radio, toNumber, useDebounced } from "@/components/catalog/filters";
import { ProductCard } from "@/components/catalog/ProductCard";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";

type State = { kind: "loading" } | { kind: "ok"; products: ProductSummaryDto[] } | { kind: "error"; message: string };

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
const input = "h-12 w-full min-w-0 rounded-md border border-borde-campo bg-white px-3 focus-visible:outline-2 focus-visible:outline-azul";

/** Tienda de electrónicos (TIE-06): nuevos y usados, filtrables por estado. Los filtros van al servidor; aquí solo se eligen. */
export function ElectronicsShopView() {
  const [categories, setCategories] = useState<ElectronicsCategory[]>([]);
  const [usages, setUsages] = useState<ProductUsage[]>([]);
  const [brandId, setBrandId] = useState("");
  const [text, setText] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [brands, setBrands] = useState<PublicBrandDto[]>([]);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);

  const q = useDebounced(text.trim());
  const minPrice = useDebounced(min);
  const maxPrice = useDebounced(max);

  useEffect(() => {
    let alive = true;
    getPublicBrands()
      .then((b) => alive && setBrands(b))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const load = useCallback(async (filters: ProductFilters) => {
    const mine = ++latest.current;
    setState({ kind: "loading" });
    try {
      const products = await getProducts(filters);
      if (mine === latest.current) setState({ kind: "ok", products });
    } catch (e) {
      if (mine === latest.current) setState({ kind: "error", message: e instanceof ApiError ? e.message : "No pudimos cargar los productos. Intenta de nuevo." });
    }
  }, []);

  useEffect(() => {
    const filters: ProductFilters = { area: "Electronics" };
    if (usages.length > 0) filters.usage = usages.join(",");
    if (categories.length > 0) filters.category = categories.join(",");
    if (brandId) filters.brandId = brandId;
    const lo = toNumber(minPrice);
    const hi = toNumber(maxPrice);
    if (lo !== undefined) filters.minPrice = lo;
    if (hi !== undefined) filters.maxPrice = hi;
    if (q) filters.q = q;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga desde la API cada vez que cambian los filtros
    void load(filters);
  }, [categories, usages, brandId, minPrice, maxPrice, q, attempt, load]);

  return (
    <main data-testid="electronicos" className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-10 md:px-6 md:py-14">
      <h1 data-testid="electronicos-titulo" className="font-titulo text-3xl font-bold text-azul-oscuro md:text-[34px]">
        Tienda de electrónicos
      </h1>
      <p className="mt-2 max-w-[44em] text-gris">Ordena en línea, elige dónde y cuándo recoger, y paga en efectivo o por transferencia.</p>

      <div className="mt-8 flex flex-col gap-8 md:flex-row">
        <form onSubmit={(e) => e.preventDefault()} aria-label="Filtros" data-testid="electronicos-filtros" className="flex w-full flex-col gap-5 md:w-[250px] md:shrink-0">
          <label className="flex flex-col gap-1.5 font-semibold text-azul-oscuro">
            Buscar
            <input data-testid="electronicos-buscar" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nombre o modelo" className={`${input} font-normal text-azul-oscuro`} />
          </label>

          <Group title="Categoría">
            {ELECTRONICS_CATEGORIES.map((c) => (
              <Check key={c.value} testId={`electronicos-categoria-${c.value}`} label={c.label} checked={categories.includes(c.value)} onChange={() => setCategories((l) => toggle(l, c.value))} />
            ))}
          </Group>

          <Group title="Estado">
            {USAGES.map((u) => (
              <Check key={u.value} testId={`electronicos-estado-${u.value}`} label={u.label} checked={usages.includes(u.value)} onChange={() => setUsages((l) => toggle(l, u.value))} />
            ))}
          </Group>

          {brands.length > 0 ? (
            <Group title="Marca">
              <Radio testId="electronicos-marca-todas" name="marca-electronicos" label="Todas" checked={brandId === ""} onChange={() => setBrandId("")} />
              {brands.map((b) => (
                <Radio key={b.id} testId={`electronicos-marca-${b.id}`} name="marca-electronicos" label={b.name} checked={brandId === b.id} onChange={() => setBrandId(b.id)} />
              ))}
            </Group>
          ) : null}

          <Group title="Precio, RD$">
            <div className="flex gap-3">
              <input data-testid="electronicos-precio-min" type="number" inputMode="decimal" min={0} aria-label="Precio mínimo" placeholder="Mínimo" value={min} onChange={(e) => setMin(e.target.value)} className={input} />
              <input data-testid="electronicos-precio-max" type="number" inputMode="decimal" min={0} aria-label="Precio máximo" placeholder="Máximo" value={max} onChange={(e) => setMax(e.target.value)} className={input} />
            </div>
          </Group>
        </form>

        <section aria-live="polite" className="min-w-0 flex-1">
          {state.kind === "loading" ? (
            <p data-testid="electronicos-cargando" role="status" className="text-gris">
              Cargando productos…
            </p>
          ) : null}
          {state.kind === "error" ? (
            <div className="flex flex-col items-start gap-3">
              <ErrorMessage testId="electronicos-error">{state.message}</ErrorMessage>
              <Button testId="electronicos-reintentar" onClick={() => setAttempt((a) => a + 1)}>
                Reintentar
              </Button>
            </div>
          ) : null}
          {state.kind === "ok" && state.products.length === 0 ? (
            <p data-testid="electronicos-vacio" className="rounded-xl border border-borde bg-white p-6 text-gris">
              No hay productos con esos filtros. Prueba quitando alguno.
            </p>
          ) : null}
          {state.kind === "ok" && state.products.length > 0 ? (
            <ul data-testid="electronicos-lista" className="grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {state.products.map((p) => (
                <ProductCard key={p.id} product={p} prefix="electronicos" basePath="/electronicos" linkLabel="Ver producto" />
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </main>
  );
}
