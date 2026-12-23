"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError, getProduct } from "@/lib/api/client";
import type { ProductDetailDto } from "@/lib/api/types";
import { addToCart, MAX_QUANTITY, MIN_QUANTITY } from "@/lib/cart/cart";
import { installText, money } from "@/lib/catalog/format";
import { useWhatsAppSubject } from "@/lib/site/subject";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";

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

const BackLink = () => (
  <Link data-testid="equipo-volver" href="/equipos" className="font-medium text-azul underline">
    Volver a intercomunicadores
  </Link>
);

/** Página de un equipo (EQU-08): imágenes, precio, instalación, garantía solo si existe, cantidad y carrito. */
export function ProductDetailView({ id }: { id: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [selected, setSelected] = useState(0);
  const [quantity, setQuantity] = useState(MIN_QUANTITY);
  const [added, setAdded] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "ok", product: await getProduct(id) });
    } catch (e) {
      if (e instanceof ApiError && e.code === "PRODUCTO_NO_ENCONTRADO") setState({ kind: "missing", message: e.message });
      else setState({ kind: "error", message: e instanceof ApiError ? e.message : "No pudimos cargar el equipo. Intenta de nuevo." });
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void load();
  }, [load]);

  const product = state.kind === "ok" ? state.product : null;
  useWhatsAppSubject(product ? `el equipo ${product.name}` : null);

  if (state.kind === "loading")
    return (
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-10 md:px-6">
        <p data-testid="equipo-cargando" role="status" className="text-gris">
          Cargando el equipo…
        </p>
      </main>
    );

  if (state.kind === "missing")
    return (
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col items-start gap-4 px-5 py-10 md:px-6">
        <p data-testid="equipo-no-encontrado" role="alert" className="text-lg text-azul-oscuro">
          {state.message}
        </p>
        <BackLink />
      </main>
    );

  if (state.kind === "error" || !product)
    return (
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col items-start gap-4 px-5 py-10 md:px-6">
        <ErrorMessage testId="equipo-error">{state.kind === "error" ? state.message : ""}</ErrorMessage>
        <Button testId="equipo-reintentar" onClick={() => void load()}>
          Reintentar
        </Button>
        <BackLink />
      </main>
    );

  const main = product.images[selected] ?? product.images[0];
  const duration = installText(product.installMinutes);
  const brandModel = [product.brandName, product.model].filter(Boolean).join(" ");

  return (
    <main data-testid="equipo" className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-8 md:px-6 md:py-10">
      <BackLink />
      <div className="mt-6 grid gap-8 md:grid-cols-[1.4fr_1fr] md:gap-12">
        <div className="min-w-0">
          <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-azul-claro text-gris">
            {main ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL temporal firmada que cambia en cada consulta
              <img data-testid="equipo-imagen-principal" src={main.url} alt={product.name} className="size-full object-cover" />
            ) : (
              <span data-testid="equipo-sin-foto">Sin foto</span>
            )}
          </div>
          {product.images.length > 1 ? (
            <ul className="mt-3 grid list-none grid-cols-4 gap-3 p-0">
              {product.images.map((img, i) => (
                <li key={img.id}>
                  <button
                    type="button"
                    data-testid={`equipo-miniatura-${img.id}`}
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
          <h1 data-testid="equipo-nombre" className="font-titulo text-3xl font-extrabold text-azul-oscuro md:text-4xl">
            {product.name}
          </h1>
          {brandModel ? (
            <p data-testid="equipo-marca-modelo" className="mt-2 text-gris">
              {brandModel}
            </p>
          ) : null}
          <p data-testid="equipo-precio" className="mt-5 font-titulo text-3xl font-bold text-azul-oscuro">
            {money(product.price)}
          </p>
          {product.installationIncluded ? (
            <p data-testid="equipo-instalacion-incluida" className="mt-1">
              Instalación incluida. Solo se suma la tarifa por distancia.
            </p>
          ) : null}
          {product.description ? (
            <p data-testid="equipo-descripcion" className="mt-5 whitespace-pre-line text-gris">
              {product.description}
            </p>
          ) : null}

          {!product.available ? (
            <p data-testid="equipo-agotado" role="status" className="mt-5 font-semibold text-rojo">
              Agotado
            </p>
          ) : null}

          <p className="mt-6 font-semibold text-azul-oscuro" id="cantidad-etiqueta">
            Cantidad
          </p>
          <div role="group" aria-labelledby="cantidad-etiqueta" className="mt-2 inline-flex items-center rounded-md border border-borde-campo bg-white">
            <button
              type="button"
              data-testid="equipo-cantidad-menos"
              aria-label="Una menos"
              disabled={!product.available || quantity <= MIN_QUANTITY}
              onClick={() => setQuantity((q) => q - 1)}
              className={stepper}
            >
              −
            </button>
            <span data-testid="equipo-cantidad" aria-live="polite" className="w-12 text-center text-lg font-semibold">
              {quantity}
            </span>
            <button
              type="button"
              data-testid="equipo-cantidad-mas"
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
              testId="equipo-ordenar"
              disabled={!product.available}
              className="w-full"
              onClick={() => {
                addToCart(product.id, quantity);
                router.push("/carrito");
              }}
            >
              Ordenar
            </Button>
            <Button
              testId="equipo-agregar"
              variant="outline"
              disabled={!product.available}
              className="w-full"
              onClick={() => {
                addToCart(product.id, quantity);
                setAdded(true);
              }}
            >
              Agregar al carrito
            </Button>
            {added ? (
              <p data-testid="equipo-agregado" role="status" className="font-semibold text-verde">
                Agregado al carrito.
              </p>
            ) : null}
          </div>

          <dl className="mt-8 border-b border-borde">
            {product.includes ? (
              <Row testId="equipo-incluye" label="Incluye">
                {product.includes}
              </Row>
            ) : null}
            {duration ? (
              <Row testId="equipo-instalacion" label="Instalación">
                {duration}
              </Row>
            ) : null}
            {product.warranty ? (
              <Row testId="equipo-garantia" label="Garantía">
                {product.warranty}
              </Row>
            ) : null}
            <Row testId="equipo-pago" label="Pago">
              Un pago inicial acordado después de aprobar el pedido.
            </Row>
          </dl>
        </div>
      </div>
    </main>
  );
}
