"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StepHeader } from "@/components/repair/StepHeader";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { lineKind, MAX_QUANTITY, MIN_QUANTITY, removeFromCart, setQuantity, useCart } from "@/lib/cart/cart";
import type { CartKind } from "@/lib/cart/cart";
import { cartReady, equipmentSubtotal, lineProblem, useCartProducts } from "@/lib/cart/useCartProducts";
import type { CartEntry } from "@/lib/cart/useCartProducts";
import { pesos } from "@/lib/visits/money";

const stepper = "flex size-11 items-center justify-center text-xl font-semibold text-azul focus-visible:outline-2 focus-visible:outline-azul disabled:cursor-not-allowed disabled:opacity-40";

const COPY: Record<CartKind, { catalog: string; catalogLabel: string; thing: string; next: string; nextLabel: string }> = {
  equipment: { catalog: "/equipos", catalogLabel: "Ver los equipos", thing: "equipos", next: "/comprar/ubicacion", nextLabel: "Continuar con la dirección" },
  electronics: { catalog: "/electronicos", catalogLabel: "Ver los electrónicos", thing: "productos", next: "/comprar-electronicos/recogida", nextLabel: "Continuar con la recogida" },
};

const tab = (on: boolean) =>
  `min-h-12 flex-1 px-3 font-semibold focus-visible:outline-2 focus-visible:outline-azul ${on ? "bg-azul text-white" : "bg-white text-azul-oscuro"}`;

/**
 * Tu carrito (021 y 025, diseño carrito): pestañas Equipos y Electrónicos, cada una se compra por separado (los equipos se instalan
 * y los electrónicos se recogen). Al abrir revisa cada línea contra el catálogo (EQU-02): un producto inactivo, agotado o sin instalación
 * en línea se marca y no deja continuar. La tarifa por distancia de los equipos se conoce con la dirección.
 */
export function CartView() {
  const all = useCart();
  const [chosen, setChosen] = useState<CartKind | null>(null);
  const hasEquipment = all.some((l) => l.kind !== "electronics");
  const hasElectronics = all.some((l) => l.kind === "electronics");
  // Sin elegir pestaña: la de equipos, salvo que solo haya electrónicos o la dirección pida la otra (?pestana=electronicos).
  const [fromUrl, setFromUrl] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la dirección solo se lee en el navegador, una vez
    setFromUrl(new URLSearchParams(window.location.search).get("pestana") === "electronicos");
  }, []);
  const kind: CartKind = chosen ?? (fromUrl || (!hasEquipment && hasElectronics) ? "electronics" : "equipment");

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <StepHeader testId="carrito" step={1} back={<Link data-testid="carrito-volver" href={kind === "equipment" ? "/equipos" : "/electronicos"} className="py-1 font-medium text-azul underline">Volver</Link>} />
      <h1 data-testid="carrito-titulo" className="font-titulo text-3xl font-bold text-azul-oscuro">
        Tu carrito
      </h1>

      <div role="tablist" aria-label="Qué vas a comprar" className="flex overflow-hidden rounded-md border border-borde-campo">
        <button type="button" role="tab" id="carrito-tab-equipos" data-testid="carrito-pestana-equipos" aria-selected={kind === "equipment"} aria-controls="carrito-panel" onClick={() => setChosen("equipment")} className={tab(kind === "equipment")}>
          Equipos
        </button>
        <button type="button" role="tab" id="carrito-tab-electronicos" data-testid="carrito-pestana-electronicos" aria-selected={kind === "electronics"} aria-controls="carrito-panel" onClick={() => setChosen("electronics")} className={tab(kind === "electronics")}>
          Electrónicos
        </button>
      </div>

      <div role="tabpanel" id="carrito-panel" aria-labelledby={kind === "equipment" ? "carrito-tab-equipos" : "carrito-tab-electronicos"} className="flex flex-col gap-6">
        <CartPane key={kind} kind={kind} />
      </div>
    </main>
  );
}

function CartPane({ kind }: { kind: CartKind }) {
  const router = useRouter();
  const lines = useCart(kind);
  const { entries, reload } = useCartProducts(lines);
  const copy = COPY[kind];
  const electronics = kind === "electronics";
  const loading = entries.some((e) => e.state.kind === "loading");
  const failed = entries.find((e) => e.state.kind === "error");
  const subtotal = equipmentSubtotal(entries);
  const ready = cartReady(entries);

  if (lines.length === 0)
    return (
      <section data-testid="carrito-vacio" className="flex flex-col items-start gap-4 rounded-xl border border-borde bg-white p-5">
        <p className="text-lg text-azul-oscuro">{electronics ? "No tienes electrónicos en el carrito." : "Tu carrito está vacío."}</p>
        <Link data-testid="carrito-catalogo" href={copy.catalog} className="font-semibold text-azul underline">
          {copy.catalogLabel}
        </Link>
      </section>
    );

  return (
    <>
      {loading ? (
        <p data-testid="carrito-cargando" role="status" className="text-gris">
          Revisando tu carrito…
        </p>
      ) : null}
      {failed && failed.state.kind === "error" ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorMessage testId="carrito-error">{failed.state.message}</ErrorMessage>
          <Button testId="carrito-reintentar" onClick={reload}>
            Reintentar
          </Button>
        </div>
      ) : null}

      <ul className="flex flex-col gap-4">
        {entries.map((entry) => (
          <Line key={entry.line.id} entry={entry} />
        ))}
      </ul>

      <section data-testid="carrito-resumen" className="rounded-xl border border-borde bg-white p-5">
        <dl className="flex flex-col gap-1">
          <div data-testid={electronics ? "carrito-electronicos" : "carrito-equipos"} className="flex justify-between py-1">
            <dt>{electronics ? "Electrónicos" : "Equipos"}</dt>
            <dd>{pesos(subtotal)}</dd>
          </div>
          {electronics ? null : (
            <div data-testid="carrito-distancia" className="flex justify-between gap-4 py-1">
              <dt>Tarifa por distancia</dt>
              <dd className="text-right text-gris">Según tu dirección</dd>
            </div>
          )}
          <div data-testid="carrito-subtotal" className="mt-2 flex justify-between border-t border-borde pt-3 text-xl font-semibold text-azul-oscuro">
            <dt>{electronics ? "Total" : "Subtotal"}</dt>
            <dd>{pesos(subtotal)}</dd>
          </div>
        </dl>
      </section>

      <p data-testid="carrito-pago" className="text-gris">
        {electronics
          ? "Los recoges en el punto que elijas y pagas en efectivo o por transferencia."
          : "Después de aprobar el proyecto acordamos contigo un pago inicial. El resto se paga contra entrega."}
      </p>
      <p className="text-sm text-gris">Los equipos se instalan y los electrónicos se recogen, por eso se ordenan por separado.</p>

      {!ready && !loading && !failed ? (
        <p data-testid="carrito-bloqueado" role="status" className="font-semibold text-ocre">
          Quita los {copy.thing} marcados para continuar.
        </p>
      ) : null}
      <Button testId="carrito-continuar" disabled={!ready} onClick={() => router.push(copy.next)}>
        {copy.nextLabel}
      </Button>
    </>
  );
}

function Line({ entry }: { entry: CartEntry }) {
  const { line, state } = entry;
  const id = line.id;
  const problem = lineProblem(entry);
  const electronics = lineKind(line) === "electronics";
  const product = state.kind === "ok" ? state.product : null;
  const image = product?.images[0];

  return (
    <li data-testid={`carrito-linea-${id}`} className="flex gap-4 rounded-xl border border-borde bg-white p-4">
      <div className="flex size-[84px] shrink-0 items-center justify-center overflow-hidden rounded-md bg-azul-claro text-sm text-gris">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL temporal firmada que cambia en cada consulta
          <img data-testid={`carrito-imagen-${id}`} src={image.url} alt={product?.name ?? ""} className="size-full object-cover" />
        ) : (
          <span>Foto</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h2 data-testid={`carrito-nombre-${id}`} className="break-words font-semibold text-azul-oscuro">
          {product ? product.name : state.kind === "gone" ? (electronics ? "Producto no disponible" : "Equipo no disponible") : "Cargando…"}
        </h2>
        {product && electronics ? (
          <p data-testid={`carrito-estado-${id}`} className="text-gris">
            {product.usage === "Used" ? "Usado" : "Nuevo"} · Para recoger
          </p>
        ) : product ? (
          <p data-testid={`carrito-instalacion-${id}`} className="text-gris">
            Instalación incluida
          </p>
        ) : null}
        {problem ? (
          <p data-testid={`carrito-aviso-${id}`} role="alert" className="mt-1 font-semibold text-rojo">
            {problem}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Cantidad" className="inline-flex items-center rounded-md border border-borde-campo">
            <button type="button" data-testid={`carrito-menos-${id}`} aria-label="Quitar uno" disabled={line.quantity <= MIN_QUANTITY} onClick={() => setQuantity(id, line.quantity - 1)} className={stepper}>
              −
            </button>
            <span data-testid={`carrito-cantidad-${id}`} aria-live="polite" className="min-w-8 text-center font-semibold">
              {line.quantity}
            </span>
            <button type="button" data-testid={`carrito-mas-${id}`} aria-label="Agregar uno" disabled={line.quantity >= MAX_QUANTITY} onClick={() => setQuantity(id, line.quantity + 1)} className={stepper}>
              +
            </button>
          </div>
          {product && !problem ? (
            <strong data-testid={`carrito-precio-${id}`} className="font-semibold">
              {pesos(product.price * line.quantity)}
            </strong>
          ) : null}
        </div>
        <button
          type="button"
          data-testid={`carrito-quitar-${id}`}
          onClick={() => removeFromCart(id)}
          className="mt-1 min-h-11 py-1 font-semibold text-rojo underline focus-visible:outline-2 focus-visible:outline-azul"
        >
          Quitar
        </button>
      </div>
    </li>
  );
}
