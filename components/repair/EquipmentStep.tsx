"use client";

import { useEffect, useState } from "react";
import { PhotoPicker } from "@/components/photos/PhotoPicker";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApartmentsField } from "./ApartmentsField";
import { ApiError, getPublicBrands } from "@/lib/api/client";
import type { PublicBrandDto, RepairSymptom } from "@/lib/api/types";
import { PROPERTIES, SYMPTOMS } from "@/lib/repair/labels";
import { useRepairDraft } from "@/lib/repair/draft";
import { equipmentErrors } from "@/lib/repair/validation";
import type { EquipmentErrors } from "@/lib/repair/validation";

type Brands = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; brands: PublicBrandDto[] };

/**
 * Paso 1 de 4: ¿Qué le pasa a tu equipo? (012, diseño reparar-1-equipo). Marca, modelo, síntomas, tipo de inmueble y fotos.
 * Lo escrito se guarda en el borrador: volver de otro paso no lo borra.
 */
export function EquipmentStep({ onContinue }: { onContinue: () => void }) {
  const { draft, update, ready } = useRepairDraft();
  const [brands, setBrands] = useState<Brands>({ kind: "loading" });
  const [errors, setErrors] = useState<EquipmentErrors>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getPublicBrands().then(
      (list) => {
        if (!cancelled) setBrands({ kind: "ready", brands: list });
      },
      (e: unknown) => {
        if (!cancelled) setBrands({ kind: "error", message: e instanceof ApiError ? e.message : "No pudimos cargar las marcas. Intenta de nuevo." });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const clearError = (key: keyof EquipmentErrors) => setErrors((current) => ({ ...current, [key]: undefined }));

  const toggle = (symptom: RepairSymptom) => {
    const next = draft.symptoms.includes(symptom) ? draft.symptoms.filter((s) => s !== symptom) : [...draft.symptoms, symptom];
    update({ symptoms: next });
    clearError("symptoms");
    if (symptom === "Other") clearError("description");
  };

  const next = () => {
    const found = equipmentErrors(draft);
    setErrors(found);
    if (Object.keys(found).length === 0) onContinue();
  };

  // El borrador se lee de la pestaña al montar: hasta entonces no se dibuja el formulario (el selector de fotos toma las suyas solo al empezar).
  if (!ready) return null;

  const showOther = draft.symptoms.includes("Other");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">¿Qué le pasa a tu equipo?</h1>
        <p className="mt-2 text-gris">Reparamos intercomunicadores y control de acceso.</p>
      </div>

      {brands.kind === "error" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorMessage testId="reparar-marcas-error">{brands.message}</ErrorMessage>
          <Button testId="reparar-marcas-reintentar" variant="outline" compact onClick={() => { setBrands({ kind: "loading" }); setAttempt((n) => n + 1); }}>
            Reintentar
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="reparar-marca" className="font-semibold text-azul-oscuro">
          Marca
        </label>
        <select
          id="reparar-marca"
          data-testid="reparar-marca"
          value={draft.brand}
          disabled={brands.kind === "loading"}
          aria-invalid={errors.brand ? true : undefined}
          onChange={(e) => {
            const option = e.target.selectedOptions[0];
            update({ brand: e.target.value, brandName: e.target.value === "other" ? "Otra" : (option?.textContent ?? "") });
            clearError("brand");
          }}
          className={`h-12 w-full rounded-md border bg-white px-3.5 text-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul ${errors.brand ? "border-rojo" : "border-borde-campo"}`}
        >
          <option value="">{brands.kind === "loading" ? "Cargando…" : "Elige la marca"}</option>
          {brands.kind === "ready" ? brands.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>) : null}
          <option value="other">Otra</option>
        </select>
        {errors.brand ? <p data-testid="reparar-marca-error" className="text-sm text-rojo">{errors.brand}</p> : null}
      </div>

      {draft.brand === "other" ? (
        <Field
          testId="reparar-otra-marca"
          label="¿Cuál marca?"
          placeholder="Escribe la marca"
          maxLength={50}
          value={draft.otherBrand}
          error={errors.otherBrand}
          onChange={(e) => { update({ otherBrand: e.target.value }); clearError("otherBrand"); }}
        />
      ) : null}

      <Field
        testId="reparar-modelo"
        label="Modelo (opcional)"
        placeholder="Suele estar detrás del equipo"
        maxLength={80}
        value={draft.model}
        onChange={(e) => update({ model: e.target.value })}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold text-azul-oscuro">Síntomas</legend>
        <div className="overflow-hidden rounded-lg border border-borde bg-white">
          {SYMPTOMS.map((s) => (
            <label key={s.value} className={`flex min-h-[52px] items-center gap-4 border-b border-borde px-4 last:border-b-0 ${draft.symptoms.includes(s.value) ? "bg-azul-claro" : ""}`}>
              <input type="checkbox" data-testid={`reparar-sintoma-${s.value}`} checked={draft.symptoms.includes(s.value)} onChange={() => toggle(s.value)} className="size-5 accent-azul" />
              <span>{s.label}</span>
            </label>
          ))}
          {showOther ? (
            <div className="border-t border-borde p-4">
              <label htmlFor="reparar-descripcion" className="font-semibold text-azul-oscuro">
                Describe el problema
              </label>
              <textarea
                id="reparar-descripcion"
                data-testid="reparar-descripcion"
                rows={4}
                maxLength={1000}
                placeholder="Ejemplo: se apaga cuando llueve"
                value={draft.description}
                aria-invalid={errors.description ? true : undefined}
                onChange={(e) => { update({ description: e.target.value }); clearError("description"); }}
                className={`mt-2 w-full rounded-md border bg-white px-3.5 py-3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul ${errors.description ? "border-rojo" : "border-borde-campo"}`}
              />
              {errors.description ? (
                <p data-testid="reparar-descripcion-error" className="text-sm text-rojo">{errors.description}</p>
              ) : (
                <p className="mt-1 text-gris">Obligatorio si marcas “Otro problema”.</p>
              )}
            </div>
          ) : null}
        </div>
        {errors.symptoms ? <p data-testid="reparar-sintomas-error" className="text-sm text-rojo">{errors.symptoms}</p> : null}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold text-azul-oscuro">¿Dónde está instalado?</legend>
        <div className="grid grid-cols-3 gap-3">
          {PROPERTIES.map((p) => (
            <label key={p.value} className={`flex min-h-[64px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 px-2 text-center ${draft.propertyType === p.value ? "border-azul bg-azul-claro" : "border-borde bg-white"}`}>
              <input
                type="radio"
                name="reparar-inmueble"
                data-testid={`reparar-inmueble-${p.value}`}
                checked={draft.propertyType === p.value}
                onChange={() => { update(p.value === "Building" ? { propertyType: p.value } : { propertyType: p.value, apartmentCount: "" }); clearError("propertyType"); clearError("apartmentCount"); }}
                className="size-5 radio-flt"
              />
              {p.label}
            </label>
          ))}
        </div>
        {errors.propertyType ? <p data-testid="reparar-inmueble-error" className="text-sm text-rojo">{errors.propertyType}</p> : null}
      </fieldset>

      {draft.propertyType === "Building" ? (
        <ApartmentsField
          testId="reparar-apartamentos"
          label="Cantidad de apartamentos"
          help="Opcional. Nos ayuda a preparar la visita."
          placeholder="Ejemplo: 24"
          value={draft.apartmentCount}
          error={errors.apartmentCount}
          onChange={(v) => { update({ apartmentCount: v }); clearError("apartmentCount"); }}
        />
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold text-azul-oscuro">
          Fotos <span className="font-normal text-gris">(hasta 3)</span>
        </h2>
        <PhotoPicker initial={draft.photos} onChange={() => {}} onPhotosChange={(photos) => update({ photos })} />
      </section>

      <Button testId="reparar-continuar" onClick={next}>
        Continuar
      </Button>
    </div>
  );
}
