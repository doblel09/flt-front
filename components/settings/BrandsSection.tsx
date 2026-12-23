"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, createBrand, updateBrand } from "@/lib/api/client";
import type { BrandDto } from "@/lib/api/types";
import { SettingsSection } from "./SettingsSection";

const clean = (name: string) => name.trim().split(/\s+/).filter(Boolean).join(" ");
const key = (name: string) => clean(name).toUpperCase();
const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";

/** REP-06: las marcas de la lista del cliente. Agregar o quitar una marca se aplica al instante (no espera a «Guardar cambios»). */
export function BrandsSection({ initial }: { initial: BrandDto[] }) {
  const [brands, setBrands] = useState(initial);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const upsert = (brand: BrandDto) =>
    setBrands((current) => (current.some((b) => b.id === brand.id) ? current.map((b) => (b.id === brand.id ? brand : b)) : [...current, brand]));

  async function run(action: () => Promise<BrandDto>) {
    setError(null);
    setBusy(true);
    try {
      upsert(await action());
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    const wanted = clean(name);
    if (!wanted) {
      setError("Escribe el nombre de la marca.");
      return;
    }

    // Una marca que se quitó antes se vuelve a activar, en lugar de chocar con su propio nombre.
    const removed = brands.find((b) => !b.isActive && key(b.name) === key(wanted));
    const done = await run(() => (removed ? updateBrand(removed.id, removed.name, true) : createBrand(wanted)));
    if (done) setName("");
  }

  const active = brands.filter((b) => b.isActive).sort((a, b) => a.name.localeCompare(b.name, "es"));

  return (
    <SettingsSection testId="marcas-seccion" title="Marcas para reparación" note="Técnico y administrador. “Otra” siempre aparece al final.">
      <ul data-testid="marcas-lista" className="mb-4 flex flex-wrap gap-2">
        {active.map((brand) => (
          <li
            key={brand.id}
            data-testid={`marcas-item-${brand.id}`}
            className="inline-flex min-h-11 items-center gap-1 rounded-full border border-borde bg-white pl-4 pr-1 font-semibold text-azul-oscuro"
          >
            {brand.name}
            <button
              type="button"
              data-testid={`marcas-quitar-${brand.id}`}
              aria-label={`Quitar ${brand.name}`}
              disabled={busy}
              onClick={() => void run(() => updateBrand(brand.id, brand.name, false))}
              className="inline-flex size-9 items-center justify-center rounded-full text-gris hover:bg-fondo focus-visible:outline-2 focus-visible:outline-azul disabled:opacity-60"
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      {error ? <ErrorMessage testId="marcas-error">{error}</ErrorMessage> : null}

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1">
          <Field testId="marcas-nombre" label="Nueva marca" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />
        </div>
        <Button testId="marcas-agregar" variant="outline" loading={busy} onClick={() => void add()}>
          Agregar marca
        </Button>
      </div>
    </SettingsSection>
  );
}
