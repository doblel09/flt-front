"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { ApiError, createProduct, getBrands, getPanelProduct, getPanelProducts, updateProduct, uploadProductPhoto } from "@/lib/api/client";
import type { BrandDto, ProductAdminDto, ProductCategory, ProductUsage, PropertyType, SaveProductRequest } from "@/lib/api/types";
import { ELECTRONICS_CATEGORIES, PANEL_CATEGORIES, PROPERTY_TYPES, USAGES } from "@/lib/catalog/format";
import { PhotoPicker } from "@/components/photos/PhotoPicker";
import { ApartmentsField } from "@/components/repair/ApartmentsField";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { APARTMENTS_ERROR, apartmentError, parseApartments } from "@/lib/repair/apartments";

const MAX_PRODUCT_PHOTOS = 6;
const control = "w-full rounded-md border bg-white px-3.5 text-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul";

type Errors = Partial<Record<"name" | "category" | "price" | "stock" | "minutes" | "usage" | "condition" | "capacity", string>>;

function Labeled({ label, error, testId, children }: { label: string; error?: string; testId: string; children: (id: string, errorId: string | undefined) => React.ReactNode }) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold text-azul-oscuro">
        {label}
      </label>
      {children(id, errorId)}
      {error ? (
        <p id={errorId} data-testid={`${testId}-error`} className="text-sm text-rojo">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const whole = (text: string) => /^\d+$/.test(text.trim());

/**
 * Crear o editar un producto con hasta 6 fotos. De intercomunicación por omisión; con `area="Electronics"` (023) es un electrónico:
 * estado Nuevo o Usado, condición solo en usados, sin instalación. Al editar, el área es la del producto.
 */
export function ProductForm({ id, area: newArea = "Intercom" }: { id?: string; area?: "Intercom" | "Electronics" }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState(id === undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [brands, setBrands] = useState<BrandDto[]>([]);
  const [existing, setExisting] = useState<ProductAdminDto | null>(null);

  const [name, setName] = useState("");
  const [model, setModel] = useState("");
  const [brandId, setBrandId] = useState("");
  const [brandName, setBrandName] = useState("");
  const [brandSuggestions, setBrandSuggestions] = useState<string[]>([]);
  const listId = useId();
  const [category, setCategory] = useState<ProductCategory | "">("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [minutes, setMinutes] = useState("");
  const [description, setDescription] = useState("");
  const [includes, setIncludes] = useState("");
  const [types, setTypes] = useState<PropertyType[]>([]);
  const [active, setActive] = useState(false);
  const [photoIds, setPhotoIds] = useState<string[]>([]);
  const [usage, setUsage] = useState<ProductUsage | "">("");
  const [condition, setCondition] = useState("");
  const [capacity, setCapacity] = useState("");

  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    // Al crear un electrónico no hacen falta las marcas de Ajustes; al editar aún no se sabe el área.
    if (id || newArea !== "Electronics")
      getBrands()
        .then((b) => alive && setBrands(b))
        .catch(() => {});
    if (id) {
      getPanelProduct(id)
        .then((p) => {
          if (!alive) return;
          setExisting(p);
          setName(p.name);
          setModel(p.model ?? "");
          setBrandId(p.brandId ?? "");
          setBrandName(p.brandName ?? "");
          setCategory(p.category ?? "");
          setPrice(String(p.price));
          setStock(String(p.stock));
          setMinutes(String(p.installMinutes));
          setDescription(p.description ?? "");
          setIncludes(p.includes ?? "");
          setTypes(p.propertyTypes);
          setActive(p.isActive);
          setPhotoIds(p.photos.map((f) => f.id));
          setUsage(p.usage ?? "");
          setCondition(p.condition ?? "");
          setCapacity(p.apartmentCapacity ? String(p.apartmentCapacity) : "");
          setLoaded(true);
        })
        .catch((e) => alive && setLoadError(e instanceof ApiError ? e.message : "No pudimos cargar el producto. Intenta de nuevo."));
    }
    return () => {
      alive = false;
    };
  }, [id, newArea]);

  const area = existing?.area ?? newArea;
  const electronics = area === "Electronics";

  // Electrónicos escribe la marca (intercomunicación la elige de Ajustes) y sugiere las ya escritas en otros electrónicos (TIE-10).
  useEffect(() => {
    if (!loaded) return;
    let alive = true;
    if (electronics)
      getPanelProducts("Electronics")
        .then((list) => alive && setBrandSuggestions([...new Set(list.map((p) => p.brandName).filter((b): b is string => Boolean(b)))]))
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [loaded, electronics]);

  const listUrl = electronics ? "/panel/catalogo?area=electronicos" : "/panel/catalogo";

  const validate = (): Errors => {
    const e: Errors = {};
    if (!name.trim()) e.name = "Escribe el nombre.";
    if (!electronics && !category) e.category = "Elige la categoría.";
    if (electronics) {
      if (!usage) e.usage = "Elige si es nuevo o usado.";
      else if (usage === "Used" && !condition.trim()) e.condition = "Describe la condición del producto usado.";
    }
    const p = Number(price);
    if (price.trim() === "" || !Number.isFinite(p) || p < 0) e.price = "Escribe un precio válido.";
    else if (active && p === 0) e.price = "Para mostrarlo en la web, el precio debe ser mayor que 0.";
    if (!whole(stock)) e.stock = "Escribe la existencia con un número entero.";
    if (!electronics && !whole(minutes)) e.minutes = "Escribe los minutos de instalación (0 si no se sabe).";
    if (!electronics) {
      const c = apartmentError(capacity);
      if (c) e.capacity = c;
    }
    return e;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaved(false);
    setSaveError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const body: SaveProductRequest = electronics
      ? {
          area, name: name.trim(), model: model.trim() || null, category: category || null, brandName: brandName.trim() || null, price: Number(price),
          stock: Number(stock), installMinutes: 0, isActive: active, description: description.trim() || null, includes: null,
          propertyTypes: [], usage: usage || null, condition: usage === "Used" ? condition.trim() : null, photoIds,
        }
      : {
          area, name: name.trim(), model: model.trim() || null, category: category || null, brandId: brandId || null, price: Number(price),
          stock: Number(stock), installMinutes: Number(minutes), isActive: active, description: description.trim() || null, includes: includes.trim() || null,
          propertyTypes: types, usage: null, condition: null, photoIds,
          ...(parseApartments(capacity) === null ? {} : { apartmentCapacity: parseApartments(capacity) }),
        };
    setSaving(true);
    try {
      if (id) {
        const result = await updateProduct(id, body);
        setExisting(result);
        setSaved(true);
      } else {
        await createProduct(body);
        router.push(listUrl);
      }
    } catch (e) {
      const fields = e instanceof ApiError && e.code === "PRODUCTO_INVALIDO" ? ((e.data as { fields?: string[] } | undefined)?.fields ?? []) : [];
      if (fields.includes("apartmentCapacity")) setErrors({ capacity: APARTMENTS_ERROR });
      else setSaveError(e instanceof ApiError ? e.message : "No pudimos guardar el producto. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const toggleType = (t: PropertyType) => setTypes((current) => (current.includes(t) ? current.filter((x) => x !== t) : [...current, t]));

  if (loadError)
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorMessage testId="producto-error">{loadError}</ErrorMessage>
        <Link data-testid="producto-volver" href="/panel/catalogo" className="font-medium text-azul underline">
          Volver al catálogo
        </Link>
      </div>
    );
  if (!loaded)
    return (
      <p data-testid="producto-cargando" role="status" className="text-gris">
        Cargando el producto…
      </p>
    );

  const brandOptions = brands.filter((b) => b.isActive || b.id === brandId);
  const initialPhotos = (existing?.photos ?? []).map((f, i) => ({ id: f.id, fileName: `Foto ${i + 1}` }));

  return (
    <div data-testid="producto" className="flex flex-col gap-4">
      <Link data-testid="producto-volver" href={listUrl} className="self-start font-medium text-azul underline">
        Volver al catálogo
      </Link>
      <div>
        <h1 data-testid="producto-titulo" className="font-titulo text-2xl font-bold text-azul-oscuro">
          {id ? "Editar producto" : "Agregar producto"}
        </h1>
        <p className="text-gris">{electronics ? "Electrónicos" : "Intercomunicación"}</p>
      </div>

      <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-5 rounded-xl border border-borde bg-white p-4 md:p-6 lg:max-w-3xl">
        <Field testId="producto-nombre" label="Nombre" value={name} maxLength={120} error={errors.name} onChange={(e) => setName(e.target.value)} />

        <div className="grid gap-5 sm:grid-cols-2">
          {electronics ? (
            <>
              <Field testId="producto-marca" label="Marca" value={brandName} maxLength={50} list={listId} autoComplete="off" help="Escribe la marca. Es opcional. Hasta 50 letras." onChange={(e) => setBrandName(e.target.value)} />
              <datalist id={listId}>
                {brandSuggestions.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </>
          ) : (
            <Labeled label="Marca" testId="producto-marca">
              {(fieldId) => (
                <select id={fieldId} data-testid="producto-marca" value={brandId} onChange={(e) => setBrandId(e.target.value)} className={`${control} h-12 border-borde-campo`}>
                  <option value="">Sin marca</option>
                  {brandOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
            </Labeled>
          )}
          <Field testId="producto-modelo" label="Modelo" value={model} maxLength={60} onChange={(e) => setModel(e.target.value)} />
        </div>

        <Labeled label="Categoría" testId="producto-categoria" error={errors.category}>
          {(fieldId, errorId) => (
            <select
              id={fieldId}
              data-testid="producto-categoria"
              value={category}
              aria-invalid={errors.category ? true : undefined}
              aria-describedby={errorId}
              onChange={(e) => setCategory(e.target.value as ProductCategory | "")}
              className={`${control} h-12 ${errors.category ? "border-rojo" : "border-borde-campo"}`}
            >
              <option value="">{electronics ? "Sin categoría" : "Elige una categoría"}</option>
              {(electronics ? ELECTRONICS_CATEGORIES : PANEL_CATEGORIES).map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </Labeled>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field testId="producto-precio" label={electronics ? "Precio, RD$" : "Precio con instalación, RD$"} type="number" inputMode="decimal" min={0} step="0.01" value={price} error={errors.price} onChange={(e) => setPrice(e.target.value)} />
          <Field testId="producto-existencia" label="Existencia" type="number" inputMode="numeric" min={0} step={1} value={stock} error={errors.stock} onChange={(e) => setStock(e.target.value)} />
        </div>
        {electronics ? (
          <>
            <Labeled label="Estado" testId="producto-estado" error={errors.usage}>
              {(fieldId, errorId) => (
                <select
                  id={fieldId}
                  data-testid="producto-estado"
                  value={usage}
                  aria-invalid={errors.usage ? true : undefined}
                  aria-describedby={errorId}
                  onChange={(e) => setUsage(e.target.value as ProductUsage | "")}
                  className={`${control} h-12 ${errors.usage ? "border-rojo" : "border-borde-campo"}`}
                >
                  <option value="">Elige el estado</option>
                  {USAGES.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              )}
            </Labeled>
            {usage === "Used" ? (
              <div className="flex flex-col gap-1.5">
                <Labeled label="Condición" testId="producto-condicion" error={errors.condition}>
                  {(fieldId, errorId) => (
                    <textarea
                      id={fieldId}
                      data-testid="producto-condicion"
                      rows={3}
                      maxLength={200}
                      placeholder="Golpes, batería, piezas cambiadas"
                      value={condition}
                      aria-invalid={errors.condition ? true : undefined}
                      aria-describedby={errorId}
                      onChange={(e) => setCondition(e.target.value)}
                      className={`${control} py-3 ${errors.condition ? "border-rojo" : "border-borde-campo"}`}
                    />
                  )}
                </Labeled>
                <p className="text-sm text-gris">Obligatoria si el producto es usado. El cliente la ve antes de ordenar.</p>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <Field testId="producto-minutos" label="Minutos de instalación" type="number" inputMode="numeric" min={0} step={1} value={minutes} error={errors.minutes} onChange={(e) => setMinutes(e.target.value)} />
            <ApartmentsField
              testId="producto-capacidad"
              label="Capacidad (apartamentos)"
              help="Solo para centrales. Déjalo vacío si el equipo no es una central (por ejemplo, un teléfono)."
              value={capacity}
              error={errors.capacity}
              onChange={(v) => { setCapacity(v); setErrors((c) => ({ ...c, capacity: undefined })); }}
            />
          </>
        )}

        <Labeled label="Descripción" testId="producto-descripcion">
          {(fieldId) => (
            <textarea id={fieldId} data-testid="producto-descripcion" rows={4} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} className={`${control} border-borde-campo py-3`} />
          )}
        </Labeled>
        {electronics ? null : (
          <>
            <Labeled label="Qué incluye" testId="producto-incluye">
              {(fieldId) => (
                <textarea id={fieldId} data-testid="producto-incluye" rows={2} maxLength={500} value={includes} onChange={(e) => setIncludes(e.target.value)} className={`${control} border-borde-campo py-3`} />
              )}
            </Labeled>

            <fieldset className="flex flex-col">
              <legend className="mb-1 font-semibold text-azul-oscuro">Sirve para (sin marcar, sirve para cualquiera)</legend>
              {PROPERTY_TYPES.map((t) => (
                <label key={t.value} className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" data-testid={`producto-inmueble-${t.value}`} checked={types.includes(t.value)} onChange={() => toggleType(t.value)} className="size-5 accent-azul" />
                  {t.label}
                </label>
              ))}
            </fieldset>
          </>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-semibold text-azul-oscuro">Fotos (hasta {MAX_PRODUCT_PHOTOS})</legend>
          {existing && existing.photos.length > 0 ? (
            <ul className="grid list-none grid-cols-3 gap-2 p-0">
              {existing.photos.map((f) => (
                <li key={f.id} className="aspect-square overflow-hidden rounded-md bg-azul-claro">
                  {/* eslint-disable-next-line @next/next/no-img-element -- URL temporal firmada */}
                  <img data-testid={`producto-foto-${f.id}`} src={f.url} alt="Foto guardada del producto" className="size-full object-cover" />
                </li>
              ))}
            </ul>
          ) : null}
          <PhotoPicker max={MAX_PRODUCT_PHOTOS} upload={uploadProductPhoto} initial={initialPhotos} onChange={setPhotoIds} />
        </fieldset>

        <label className="flex min-h-11 items-center gap-3 font-semibold text-azul-oscuro">
          <input type="checkbox" data-testid="producto-activo" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-5 accent-azul" />
          Mostrar en la web
        </label>

        {saveError ? <ErrorMessage testId="producto-error">{saveError}</ErrorMessage> : null}
        {saved ? (
          <p data-testid="producto-guardado" role="status" className="font-semibold text-verde">
            Producto guardado.
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3 border-t border-borde pt-5">
          <button
            type="submit"
            data-testid="producto-guardar"
            disabled={saving}
            aria-busy={saving || undefined}
            className="inline-flex min-h-[52px] items-center justify-center rounded-md border border-azul bg-azul px-5 font-semibold text-white hover:bg-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:opacity-60"
          >
            Guardar producto
          </button>
          {id ? (
            <Link data-testid="producto-ver" href={`${electronics ? "/electronicos" : "/equipos"}/${id}`} className="inline-flex min-h-[52px] items-center justify-center rounded-md border border-azul bg-white px-5 font-semibold text-azul hover:bg-azul-claro">
              Ver en la web
            </Link>
          ) : null}
        </div>
      </form>
    </div>
  );
}
