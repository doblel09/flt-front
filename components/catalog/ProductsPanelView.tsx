"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError, getPanelProducts, updateProduct } from "@/lib/api/client";
import type { ProductAdminDto, SaveProductRequest } from "@/lib/api/types";
import { installText, money, usageLabel } from "@/lib/catalog/format";
import { ResponsiveList } from "@/components/panel/ResponsiveList";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";

type State = { kind: "loading" } | { kind: "ok"; products: ProductAdminDto[] } | { kind: "error"; message: string };

/** Lo que ya tiene el producto, para guardarlo igual cambiando solo si se muestra en la web. */
export function toRequest(p: ProductAdminDto, change: Partial<SaveProductRequest> = {}): SaveProductRequest {
  return {
    area: p.area, name: p.name, model: p.model, category: p.category, brandId: p.brandId, price: p.price, stock: p.stock, installMinutes: p.installMinutes,
    isActive: p.isActive, description: p.description, includes: p.includes, propertyTypes: p.propertyTypes, usage: p.usage, condition: p.condition,
    photoIds: p.photos.map((f) => f.id), ...change,
  };
}

const stateOf = (p: ProductAdminDto) => (!p.isActive ? { label: "Inactivo", color: "text-gris" } : p.stock <= 0 ? { label: "Agotado", color: "text-rojo" } : { label: "Activo", color: "text-verde" });

/** Catálogo del panel: todos los productos del área, también los inactivos. De intercomunicación por omisión; con `area="Electronics"` (023), electrónicos. */
export function ProductsPanelView({ area = "Intercom" }: { area?: "Intercom" | "Electronics" }) {
  const electronics = area === "Electronics";
  const [state, setState] = useState<State>({ kind: "loading" });
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "ok", products: await getPanelProducts(area) });
    } catch (e) {
      setState({ kind: "error", message: e instanceof ApiError ? e.message : "No pudimos cargar el catálogo. Intenta de nuevo." });
    }
  }, [area]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void load();
  }, [load]);

  const toggle = async (p: ProductAdminDto) => {
    setBusy(p.id);
    setToggleError(null);
    try {
      const saved = await updateProduct(p.id, toRequest(p, { isActive: !p.isActive }));
      setState((s) => (s.kind === "ok" ? { kind: "ok", products: s.products.map((x) => (x.id === saved.id ? saved : x)) } : s));
    } catch (e) {
      setToggleError(e instanceof ApiError ? e.message : "No pudimos cambiar el producto. Intenta de nuevo.");
    } finally {
      setBusy(null);
    }
  };

  const term = search.trim().toLowerCase();
  const visible = state.kind === "ok" ? state.products.filter((p) => !term || `${p.name} ${p.model ?? ""}`.toLowerCase().includes(term)) : [];

  const extra = (p: ProductAdminDto) =>
    electronics ? <span data-testid={`catalogo-condicion-${p.id}`}>{p.usage ? usageLabel(p.usage) : "—"}</span> : (installText(p.installMinutes) ?? "—");
  const productLink = (p: ProductAdminDto) => (
    <Link data-testid={`catalogo-nombre-${p.id}`} href={`/panel/catalogo/${p.id}`} className="font-semibold text-azul underline">
      {p.name}
    </Link>
  );
  const stateLabel = (p: ProductAdminDto) => {
    const st = stateOf(p);
    return (
      <span data-testid={`catalogo-estado-${p.id}`} className={`font-semibold ${st.color}`}>
        {st.label}
      </span>
    );
  };
  const toggleButton = (p: ProductAdminDto) => (
    <Button testId={`catalogo-alternar-${p.id}`} variant="outline" compact loading={busy === p.id} onClick={() => void toggle(p)}>
      {p.isActive ? "Desactivar" : "Activar"}
    </Button>
  );

  return (
    <div data-testid="catalogo" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 data-testid="catalogo-titulo" className="font-titulo text-2xl font-bold text-azul-oscuro">
            Catálogo
          </h1>
          <p className="text-gris">{electronics ? "Electrónicos" : "Intercomunicación"}. Los productos inactivos no aparecen en la web.</p>
        </div>
        <Link data-testid="catalogo-agregar" href={electronics ? "/panel/catalogo/nuevo?area=electronicos" : "/panel/catalogo/nuevo"} className="inline-flex min-h-11 items-center rounded-md bg-azul px-5 font-semibold text-white hover:bg-azul-oscuro">
          Agregar producto
        </Link>
      </div>

      <input
        data-testid="catalogo-buscar"
        type="search"
        aria-label="Buscar producto"
        placeholder="Buscar producto"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="h-12 w-full rounded-md border border-borde-campo bg-white px-3.5 focus-visible:outline-2 focus-visible:outline-azul sm:max-w-xs"
      />

      {toggleError ? <ErrorMessage testId="catalogo-alternar-error">{toggleError}</ErrorMessage> : null}

      {state.kind === "loading" ? (
        <p data-testid="catalogo-cargando" role="status" className="text-gris">
          Cargando el catálogo…
        </p>
      ) : null}
      {state.kind === "error" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorMessage testId="catalogo-error">{state.message}</ErrorMessage>
          <Button testId="catalogo-reintentar" onClick={() => void load()}>
            Reintentar
          </Button>
        </div>
      ) : null}
      {state.kind === "ok" && visible.length === 0 ? (
        <p data-testid="catalogo-vacio" className="rounded-lg border border-borde bg-white p-4 text-gris">
          {state.products.length === 0 ? "Todavía no hay productos. Agrega el primero." : "Ningún producto coincide con la búsqueda."}
        </p>
      ) : null}
      {state.kind === "ok" && visible.length > 0 ? (
        <ResponsiveList
          label="Catálogo"
          items={visible}
          getKey={(p) => p.id}
          rowTestId={(p) => `catalogo-fila-${p.id}`}
          columns={[
            {
              key: "name",
              header: "Producto",
              // En tableta la columna Marca se oculta para que la tabla quepa; la marca pasa bajo el nombre (desde 1024 px vuelve a su columna).
              cell: (p) => (
                <>
                  {productLink(p)}
                  <span data-testid={`catalogo-marca-tableta-${p.id}`} className="block text-sm font-normal text-gris min-[1024px]:hidden">
                    {p.brandName ?? "—"}
                  </span>
                </>
              ),
            },
            { key: "brand", header: "Marca", className: "hidden min-[1024px]:table-cell", cell: (p) => p.brandName ?? "—" },
            { key: "price", header: "Precio", align: "right", cell: (p) => money(p.price) },
            { key: "stock", header: "Existencia", align: "right", cell: (p) => <span data-testid={`catalogo-existencia-${p.id}`}>{p.stock}</span> },
            { key: "extra", header: electronics ? "Condición" : "Instalación", cell: (p) => extra(p) },
            { key: "state", header: "Estado", cell: (p) => stateLabel(p) },
            { key: "action", header: "Acción", cell: (p) => <span className="inline-block whitespace-nowrap">{toggleButton(p)}</span> },
          ]}
          card={(p) => (
            <div className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  {productLink(p)}
                  <p className="text-gris">{p.brandName ?? "—"}</p>
                </div>
                {stateLabel(p)}
              </div>
              <dl className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-gris">Precio</dt>
                  <dd className="font-semibold">{money(p.price)}</dd>
                </div>
                <div>
                  <dt className="text-gris">Existencia</dt>
                  <dd data-testid={`catalogo-existencia-${p.id}`} className="font-semibold">{p.stock}</dd>
                </div>
                <div>
                  <dt className="text-gris">{electronics ? "Condición" : "Instalación"}</dt>
                  <dd className="font-semibold">{extra(p)}</dd>
                </div>
              </dl>
              {toggleButton(p)}
            </div>
          )}
        />
      ) : null}
    </div>
  );
}
