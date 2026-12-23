"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getProducts, getPublicBrands } from "@/lib/api/client";
import type { ProductCategory, ProductFilters, PropertyType, PublicBrandDto, ProductSummaryDto } from "@/lib/api/types";
import { CATEGORIES, PROPERTY_TYPES } from "@/lib/catalog/format";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ProductCard } from "./ProductCard";

type State = { kind: "loading" } | { kind: "ok"; products: ProductSummaryDto[] } | { kind: "error"; message: string };

const DEBOUNCE_MS = 300;

function useDebounced<T>(value: T): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [value]);
  return debounced;
}

const toNumber = (text: string): number | undefined => {
  const n = Number(text.trim());
  return text.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : undefined;
};

function Radio({ testId, name, label, checked, onChange }: { testId: string; name: string; label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="radio" name={name} data-testid={testId} checked={checked} onChange={onChange} className="size-5 accent-azul" />
      <span>{label}</span>
    </label>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1 font-semibold text-azul-oscuro">{title}</legend>
      {children}
    </fieldset>
  );
}

/** Catálogo de intercomunicadores y control de acceso (EQU-01). Los filtros van al servidor; aquí solo se eligen. */
export function CatalogView() {
  const [category, setCategory] = useState<ProductCategory | "">("");
  const [brandId, setBrandId] = useState("");
  const [propertyType, setPropertyType] = useState<PropertyType | "">("");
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
      if (mine === latest.current) setState({ kind: "error", message: e instanceof ApiError ? e.message : "No pudimos cargar los equipos. Intenta de nuevo." });
    }
  }, []);

  useEffect(() => {
    const filters: ProductFilters = {};
    if (category) filters.category = category;
    if (brandId) filters.brandId = brandId;
    if (propertyType) filters.propertyType = propertyType;
    const lo = toNumber(minPrice);
    const hi = toNumber(maxPrice);
    if (lo !== undefined) filters.minPrice = lo;
    if (hi !== undefined) filters.maxPrice = hi;
    if (q) filters.q = q;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga desde la API cada vez que cambian los filtros
    void load(filters);
  }, [category, brandId, propertyType, minPrice, maxPrice, q, attempt, load]);

  return (
    <main data-testid="equipos" className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-10 md:px-6 md:py-14">
      <h1 data-testid="equipos-titulo" className="font-titulo text-3xl font-extrabold text-azul-oscuro md:text-5xl">
        Intercomunicadores y control de acceso
      </h1>
      <p className="mt-3 text-lg text-gris">Todos incluyen instalación. Al precio solo se suma la tarifa por distancia.</p>

      <div className="mt-8 flex flex-col gap-8 md:flex-row">
        <form onSubmit={(e) => e.preventDefault()} aria-label="Filtros" data-testid="equipos-filtros" className="flex w-full flex-col gap-5 md:w-[250px] md:shrink-0">
          <label className="flex flex-col gap-1.5 font-semibold text-azul-oscuro">
            Buscar
            <input
              data-testid="equipos-buscar"
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Nombre o modelo"
              className="h-12 w-full rounded-md border border-borde-campo bg-white px-3.5 font-normal text-azul-oscuro focus-visible:outline-2 focus-visible:outline-azul"
            />
          </label>

          <Group title="Categoría">
            <Radio testId="equipos-categoria-todas" name="categoria" label="Todas" checked={category === ""} onChange={() => setCategory("")} />
            {CATEGORIES.map((c) => (
              <Radio key={c.value} testId={`equipos-categoria-${c.value}`} name="categoria" label={c.label} checked={category === c.value} onChange={() => setCategory(c.value)} />
            ))}
          </Group>

          {brands.length > 0 ? (
            <Group title="Marca">
              <Radio testId="equipos-marca-todas" name="marca" label="Todas" checked={brandId === ""} onChange={() => setBrandId("")} />
              {brands.map((b) => (
                <Radio key={b.id} testId={`equipos-marca-${b.id}`} name="marca" label={b.name} checked={brandId === b.id} onChange={() => setBrandId(b.id)} />
              ))}
            </Group>
          ) : null}

          <Group title="Para">
            <Radio testId="equipos-inmueble-todos" name="inmueble" label="Todos" checked={propertyType === ""} onChange={() => setPropertyType("")} />
            {PROPERTY_TYPES.map((p) => (
              <Radio key={p.value} testId={`equipos-inmueble-${p.value}`} name="inmueble" label={p.label} checked={propertyType === p.value} onChange={() => setPropertyType(p.value)} />
            ))}
          </Group>

          <Group title="Precio, RD$">
            <div className="flex gap-3">
              <input
                data-testid="equipos-precio-min"
                type="number"
                inputMode="decimal"
                min={0}
                aria-label="Precio mínimo"
                placeholder="Mínimo"
                value={min}
                onChange={(e) => setMin(e.target.value)}
                className="h-12 w-full min-w-0 rounded-md border border-borde-campo bg-white px-3 focus-visible:outline-2 focus-visible:outline-azul"
              />
              <input
                data-testid="equipos-precio-max"
                type="number"
                inputMode="decimal"
                min={0}
                aria-label="Precio máximo"
                placeholder="Máximo"
                value={max}
                onChange={(e) => setMax(e.target.value)}
                className="h-12 w-full min-w-0 rounded-md border border-borde-campo bg-white px-3 focus-visible:outline-2 focus-visible:outline-azul"
              />
            </div>
          </Group>
        </form>

        <section aria-live="polite" className="min-w-0 flex-1">
          {state.kind === "loading" ? (
            <p data-testid="equipos-cargando" role="status" className="text-gris">
              Cargando equipos…
            </p>
          ) : null}
          {state.kind === "error" ? (
            <div className="flex flex-col items-start gap-3">
              <ErrorMessage testId="equipos-error">{state.message}</ErrorMessage>
              <Button testId="equipos-reintentar" onClick={() => setAttempt((a) => a + 1)}>
                Reintentar
              </Button>
            </div>
          ) : null}
          {state.kind === "ok" && state.products.length === 0 ? (
            <p data-testid="equipos-vacio" className="rounded-xl border border-borde bg-white p-6 text-gris">
              No hay equipos con esos filtros. Prueba quitando alguno.
            </p>
          ) : null}
          {state.kind === "ok" && state.products.length > 0 ? (
            <ul data-testid="equipos-lista" className="grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {state.products.map((p) => (
                <ProductCard key={p.id} product={p} prefix="equipos" />
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </main>
  );
}
