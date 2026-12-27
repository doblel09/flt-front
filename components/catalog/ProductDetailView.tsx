"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getProduct } from "@/lib/api/client";
import type { ProductDetailDto } from "@/lib/api/types";
import { addToCart, MAX_QUANTITY, MIN_QUANTITY } from "@/lib/cart/cart";
import { installText, money } from "@/lib/catalog/format";
import { useWhatsAppSubject } from "@/lib/site/subject";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { CapacityLine } from "./CapacityLine";
import { PhotoViewer } from "./PhotoViewer";

type State = { kind: "loading" } | { kind: "ok"; product: ProductDetailDto } | { kind: "missing"; message: string } | { kind: "error"; message: string };

const stepper = "flex size-12 items-center justify-center text-2xl font-semibold text-azul focus-visible:outline-2 focus-visible:outline-azul disabled:cursor-not-allowed disabled:opacity-40";

function Row({ testId, label, children }: { testId: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 border-t border-borde py-4">
      <dt className="w-28 shrink-0 text-gris">{label}</dt>
      <dd data-testid={testId} className="min-w-0 flex-1 break-words">
        {children}
      </dd>
    </div>
  );
}

const BackLink = ({ p, electronics }: { p: string; electronics: boolean }) => (
  <Link data-testid={`${p}-volver`} href={electronics ? "/electronicos" : "/equipos"} className="font-medium text-azul underline">
    {electronics ? "Volver a la tienda" : "Volver a intercomunicadores"}
  </Link>
);

/**
 * Página de un equipo (EQU-08): imágenes, precio, instalación, garantía solo si existe, cantidad y carrito.
 * Con `kind="electronics"` (023 y 025) es la de un electrónico: estado Nuevo o Usado con su condición, pago al recoger, cantidad, carrito y «Ordenar».
 */
export function ProductDetailView({ id, kind = "equipment" }: { id: string; kind?: "equipment" | "electronics" }) {
  const electronics = kind === "electronics";
  const p = electronics ? "electronico" : "equipo";
  const noun = electronics ? "producto" : "equipo";
  const [state, setState] = useState<State>({ kind: "loading" });
  const [selected, setSelected] = useState(0);
  const [quantity, setQuantity] = useState(MIN_QUANTITY);
  const [added, setAdded] = useState(false);
  const [viewing, setViewing] = useState(false);
  const openRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const found = await getProduct(id);
      // Un electrónico lleva estado (Nuevo o Usado) y un equipo no: cada página solo muestra lo suyo.
      if (Boolean(found.usage) !== electronics) setState({ kind: "missing", message: `No encontramos ese ${noun}.` });
      else setState({ kind: "ok", product: found });
    } catch (e) {
      if (e instanceof ApiError && e.code === "PRODUCTO_NO_ENCONTRADO") setState({ kind: "missing", message: e.message });
      else setState({ kind: "error", message: e instanceof ApiError ? e.message : `No pudimos cargar el ${noun}. Intenta de nuevo.` });
    }
  }, [id, electronics, noun]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void load();
  }, [load]);

  const product = state.kind === "ok" ? state.product : null;
  useWhatsAppSubject(product ? `el ${noun} ${product.name}` : null);

  if (state.kind === "loading")
    return (
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-10 md:px-6">
        <p data-testid={`${p}-cargando`} role="status" className="text-gris">
          {`Cargando el ${noun}…`}
        </p>
      </main>
    );

  if (state.kind === "missing")
    return (
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col items-start gap-4 px-5 py-10 md:px-6">
        <p data-testid={`${p}-no-encontrado`} role="alert" className="text-lg text-azul-oscuro">
          {state.message}
        </p>
        <BackLink p={p} electronics={electronics} />
      </main>
    );

  if (state.kind === "error" || !product)
    return (
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col items-start gap-4 px-5 py-10 md:px-6">
        <ErrorMessage testId={`${p}-error`}>{state.kind === "error" ? state.message : ""}</ErrorMessage>
        <Button testId={`${p}-reintentar`} onClick={() => void load()}>
          Reintentar
        </Button>
        <BackLink p={p} electronics={electronics} />
      </main>
    );

  const main = product.images[selected] ?? product.images[0];
  const duration = installText(product.installMinutes);
  const brandModel = [product.brandName, product.model].filter(Boolean).join(" ");

  return (
    <main data-testid="equipo" className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-8 md:px-6 md:py-10">
      <BackLink p={p} electronics={electronics} />
      <div className="mt-6 grid gap-8 md:grid-cols-[1.4fr_1fr] md:gap-12">
        <div className="min-w-0">
          {main ? (
            <button
              ref={openRef}
              type="button"
              data-testid={`${p}-ampliar`}
              aria-label="Ampliar foto"
              onClick={() => setViewing(true)}
              className="relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-xl bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- URL temporal firmada que cambia en cada consulta */}
              <img data-testid={`${p}-imagen-principal`} src={main.url} alt={product.name} className="size-full object-contain" />
              <span aria-hidden="true" className="absolute right-2.5 bottom-2.5 flex size-11 items-center justify-center rounded-lg border border-borde bg-white/95 shadow-md">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#04143C" strokeWidth="2" strokeLinecap="round">
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <path d="M15.5 15.5L21 21M10.5 8v5M8 10.5h5" />
                </svg>
              </span>
            </button>
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-azul-claro text-gris">
              <span data-testid={`${p}-sin-foto`}>Sin foto</span>
            </div>
          )}
          {product.images.length > 1 ? (
            <ul className="mt-3 grid list-none grid-cols-4 gap-3 p-0">
              {product.images.map((img, i) => (
                <li key={img.id}>
                  <button
                    type="button"
                    data-testid={`${p}-miniatura-${img.id}`}
                    aria-label={`Ver foto ${i + 1}`}
                    aria-pressed={i === selected}
                    onClick={() => setSelected(i)}
                    className={`block aspect-square w-full overflow-hidden rounded-lg bg-azul-claro focus-visible:outline-2 focus-visible:outline-azul ${i === selected ? "ring-2 ring-azul" : ""}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- URL temporal firmada */}
                    <img src={img.url} alt="" className="size-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="min-w-0">
          <h1 data-testid={`${p}-nombre`} className="font-titulo text-3xl font-extrabold text-azul-oscuro md:text-4xl">
            {product.name}
          </h1>
          {brandModel ? (
            <p data-testid={`${p}-marca-modelo`} className="mt-2 text-gris">
              {brandModel}
            </p>
          ) : null}
          <p data-testid={`${p}-precio`} className="mt-5 font-titulo text-3xl font-bold text-azul-oscuro">
            {money(product.price)}
          </p>
          {electronics ? (
            <p data-testid={`${p}-recogida`} className="mt-1">
              Para recoger. Pagas al recibirla.
            </p>
          ) : product.installationIncluded ? (
            <p data-testid={`${p}-instalacion-incluida`} className="mt-1">
              Instalación incluida.
            </p>
          ) : null}
          <CapacityLine testId={`${p}-capacidad`} capacity={product.apartmentCapacity} large />
          {product.description ? (
            <p data-testid={`${p}-descripcion`} className="mt-5 whitespace-pre-line text-gris">
              {product.description}
            </p>
          ) : null}

          {!product.available ? (
            <p data-testid={`${p}-agotado`} role="status" className="mt-5 font-semibold text-rojo">
              Agotado
            </p>
          ) : null}

          <>
              <p className="mt-6 font-semibold text-azul-oscuro" id="cantidad-etiqueta">
                Cantidad
              </p>
              <div role="group" aria-labelledby="cantidad-etiqueta" className="mt-2 inline-flex items-center rounded-md border border-borde-campo bg-white">
                <button
                  type="button"
                  data-testid={`${p}-cantidad-menos`}
                  aria-label="Una menos"
                  disabled={!product.available || quantity <= MIN_QUANTITY}
                  onClick={() => setQuantity((q) => q - 1)}
                  className={stepper}
                >
                  −
                </button>
                <span data-testid={`${p}-cantidad`} aria-live="polite" className="w-12 text-center text-lg font-semibold">
                  {quantity}
                </span>
                <button
                  type="button"
                  data-testid={`${p}-cantidad-mas`}
                  aria-label="Una más"
                  disabled={!product.available || quantity >= MAX_QUANTITY}
                  onClick={() => setQuantity((q) => q + 1)}
                  className={stepper}
                >
                  +
                </button>
              </div>

              <div className="mt-6 flex flex-col gap-3">
                <Button
                  testId={`${p}-ordenar`}
                  disabled={!product.available}
                  className="w-full"
                  onClick={() => {
                    addToCart(product.id, quantity, electronics ? "electronics" : "equipment");
                    router.push(electronics ? "/carrito?pestana=electronicos" : "/carrito");
                  }}
                >
                  Ordenar
                </Button>
                <Button
                  testId={`${p}-agregar`}
                  variant="outline"
                  disabled={!product.available}
                  className="w-full"
                  onClick={() => {
                    addToCart(product.id, quantity, electronics ? "electronics" : "equipment");
                    setAdded(true);
                  }}
                >
                  Agregar al carrito
                </Button>
                {added ? (
                  <p data-testid={`${p}-agregado`} role="status" className="font-semibold text-verde">
                    Agregado al carrito.
                  </p>
                ) : null}
              </div>
          </>

          <dl className="mt-8 border-b border-borde">
            {electronics && product.usage ? (
              <Row testId={`${p}-estado`} label="Estado">
                {product.usage === "Used" ? `Usado${product.condition ? `. ${product.condition}` : ""}` : "Nuevo"}
              </Row>
            ) : null}
            {product.includes ? (
              <Row testId={`${p}-incluye`} label="Incluye">
                {product.includes}
              </Row>
            ) : null}
            {duration ? (
              <Row testId={`${p}-instalacion`} label="Instalación">
                {duration}
              </Row>
            ) : null}
            {product.warranty ? (
              <Row testId={`${p}-garantia`} label={product.warrantyLabel ?? "Garantía"}>
                {product.warranty}
              </Row>
            ) : null}
            <Row testId={`${p}-pago`} label="Pago">
              {electronics ? "Efectivo o transferencia, al recoger." : "Un pago inicial acordado después de aprobar el pedido."}
            </Row>
          </dl>
        </div>
      </div>
      {viewing && product.images.length > 0 ? (
        <PhotoViewer
          p={p}
          images={product.images}
          index={Math.min(selected, product.images.length - 1)}
          name={product.name}
          onIndex={setSelected}
          onClose={() => {
            setViewing(false);
            openRef.current?.focus();
          }}
        />
      ) : null}
    </main>
  );
}
