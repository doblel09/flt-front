"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError, getPanelProducts, updateProduct } from "@/lib/api/client";
import type { ProductAdminDto, SaveProductRequest } from "@/lib/api/types";
import { installText, money, usageLabel } from "@/lib/catalog/format";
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
        <div className="relative overflow-x-auto rounded-xl border border-borde bg-white">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="text-sm text-gris">
                <th className="p-3 font-semibold">Producto</th>
                <th className="p-3 font-semibold">Marca</th>
                <th className="p-3 text-right font-semibold">Precio</th>
                <th className="p-3 text-right font-semibold">Existencia</th>
                <th className="p-3 font-semibold">{electronics ? "Condición" : "Instalación"}</th>
                <th className="p-3 font-semibold">Estado</th>
                <th className="p-3 font-semibold">
                  <span className="sr-only">Acción</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const st = stateOf(p);
                return (
                  <tr key={p.id} data-testid={`catalogo-fila-${p.id}`} className="border-t border-borde">
                    <td className="p-3">
                      <Link data-testid={`catalogo-nombre-${p.id}`} href={`/panel/catalogo/${p.id}`} className="font-semibold text-azul underline">
                        {p.name}
                      </Link>
                    </td>
                    <td className="p-3">{p.brandName ?? "—"}</td>
                    <td className="p-3 text-right">{money(p.price)}</td>
                    <td data-testid={`catalogo-existencia-${p.id}`} className="p-3 text-right">{p.stock}</td>
                    {electronics ? (
                      <td data-testid={`catalogo-condicion-${p.id}`} className="p-3">
                        {p.usage ? usageLabel(p.usage) : "—"}
                      </td>
                    ) : (
                      <td className="p-3">{installText(p.installMinutes) ?? "—"}</td>
                    )}
                    <td data-testid={`catalogo-estado-${p.id}`} className={`p-3 font-semibold ${st.color}`}>
                      {st.label}
                    </td>
                    <td className="p-3">
                      <Button testId={`catalogo-alternar-${p.id}`} variant="outline" compact loading={busy === p.id} onClick={() => void toggle(p)}>
                        {p.isActive ? "Desactivar" : "Activar"}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
