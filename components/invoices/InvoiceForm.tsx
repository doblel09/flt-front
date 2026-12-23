"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import {
  ApiError, createInvoice, getOrders, getWarranties, issueInvoice, registerInvoicePayment, updateInvoice,
} from "@/lib/api/client";
import type { InvoiceDto, InvoiceLineRequest, InvoiceType, OrderListItemDto, WarrantyDto } from "@/lib/api/types";
import { pesos } from "@/lib/visits/money";
import { TYPE_LABEL, TYPE_WARRANTY_LABEL } from "./labels";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const TYPES: InvoiceType[] = ["Repair", "NewEquipment", "Electronics"];

type LineForm = { description: string; quantity: string; unitPrice: string };

const blankLine = (): LineForm => ({ description: "", quantity: "1", unitPrice: "" });

const toNumber = (value: string): number | null => {
  const text = value.trim().replace(",", ".");
  if (text === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
};

const lineTotal = (l: LineForm) => (toNumber(l.quantity) ?? 0) * (toNumber(l.unitPrice) ?? 0);

type Props = {
  /** Orden de la que viene la factura (?orderId=). */
  initialOrderId?: string | null;
  /** Un borrador que se edita. */
  invoice?: InvoiceDto;
  onCancel?: () => void;
  /** Al guardar un borrador editado; sin esto, se va al detalle de la factura. */
  onSaved?: (invoice: InvoiceDto) => void;
};

/** Crear factura (015, diseño panel-crear-factura), también para editar un borrador. El total lo calcula el servidor. */
export function InvoiceForm({ initialOrderId = null, invoice, onCancel, onSaved }: Props) {
  const router = useRouter();
  const editing = invoice !== undefined;

  const [warranties, setWarranties] = useState<WarrantyDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [orders, setOrders] = useState<OrderListItemDto[]>([]);

  const [source, setSource] = useState<"order" | "blank">(editing ? "blank" : "order");
  const [orderId, setOrderId] = useState(initialOrderId ?? "");
  const [type, setType] = useState<InvoiceType>(invoice?.type ?? "Repair");
  // null = el usuario no lo ha tocado: con una orden se muestra el nombre de su cliente.
  const [typedName, setName] = useState<string | null>(invoice?.customerName ?? null);
  const [phone, setPhone] = useState(invoice?.customerPhone ?? "");
  const [email, setEmail] = useState(invoice?.customerEmail ?? "");
  const [lines, setLines] = useState<LineForm[]>(
    invoice && invoice.lines.length > 0
      ? invoice.lines.map((l) => ({ description: l.description, quantity: String(l.quantity), unitPrice: String(l.unitPrice) }))
      : [blankLine()],
  );
  const [warranty, setWarranty] = useState<boolean | null>(invoice ? invoice.warranty.included : null);
  const [paidToday, setPaidToday] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedId, setIssuedId] = useState<string | null>(null);
  const savedId = useRef<string | null>(invoice?.id ?? null);

  useEffect(() => {
    let cancelled = false;
    getWarranties().then(
      (list) => {
        if (!cancelled) {
          setLoadError(null);
          setWarranties(list);
        }
      },
      (e: unknown) => {
        if (!cancelled) setLoadError(e instanceof ApiError ? e.message : GENERIC);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(() => {
    if (editing) return;
    let cancelled = false;
    getOrders().then(
      (list) => {
        if (!cancelled) setOrders(list.filter((o) => o.status !== "Cancelled"));
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [editing]);

  const orderCustomer = source === "order" ? (orders.find((o) => o.id === orderId)?.customer ?? "") : "";
  const name = typedName ?? orderCustomer;

  if (loadError)
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="crear-error-carga">{loadError}</ErrorMessage>
        <Button testId="crear-reintentar" onClick={() => { setWarranties(null); setAttempt((n) => n + 1); }}>
          Reintentar
        </Button>
      </div>
    );

  if (warranties === null)
    return (
      <p data-testid="crear-cargando" role="status" className="text-gris">
        Cargando…
      </p>
    );

  const effectiveType: InvoiceType = source === "order" ? "Repair" : type;
  const current = warranties.find((w) => w.type === effectiveType);
  const configured = current?.isConfigured ?? false;
  const included = configured && (warranty ?? true);
  const subtotal = lines.reduce((sum, l) => sum + lineTotal(l), 0);

  const setLine = (index: number, patch: Partial<LineForm>) => setLines((rows) => rows.map((l, i) => (i === index ? { ...l, ...patch } : l)));

  const buildLines = (): InvoiceLineRequest[] =>
    lines
      .filter((l) => l.description.trim() !== "" || l.unitPrice.trim() !== "")
      .map((l) => ({ description: l.description.trim() || null, quantity: toNumber(l.quantity), unitPrice: toNumber(l.unitPrice) }));

  const body = () => {
    return {
      customerName: name.trim() || null,
      customerEmail: email.trim() || null,
      customerPhone: phone.trim() || null,
      lines: buildLines(),
      discount: invoice ? invoice.discount : null,
      travelFee: invoice ? invoice.travelFee : null,
      includeWarranty: configured ? included : null,
    };
  };

  /** Guarda el borrador: lo crea la primera vez y después lo actualiza, para no duplicarlo si algo falla más adelante. */
  const saveDraft = async (): Promise<InvoiceDto> => {
    if (savedId.current) return updateInvoice(savedId.current, body());
    const created = await createInvoice({ ...body(), type: effectiveType, orderId: source === "order" && orderId ? orderId : null });
    savedId.current = created.id;
    return created;
  };

  const finish = (saved: InvoiceDto) => {
    if (onSaved) onSaved(saved);
    else router.push(`/panel/facturas/${saved.id}`);
  };

  const saveOnly = async () => {
    setBusy(true);
    setError(null);
    try {
      finish(await saveDraft());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  const issue = async () => {
    const paid = toNumber(paidToday) ?? 0;
    if (paidToday.trim() !== "" && (toNumber(paidToday) === null || paid < 0)) {
      setError("Escribe el pago recibido hoy como un número de 0 en adelante.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const draft = await saveDraft();
      const issued = await issueInvoice(draft.id);
      if (paid > 0) {
        try {
          await registerInvoicePayment(issued.id, paid, "Cash");
        } catch (e) {
          setIssuedId(issued.id);
          setError(`La factura se emitió, pero el pago no se registró: ${e instanceof ApiError ? e.message : GENERIC}`);
          return;
        }
      }
      finish(issued);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  const segment = (active: boolean) =>
    `min-h-12 flex-1 rounded-md border px-3 font-semibold focus-visible:outline-2 focus-visible:outline-azul disabled:opacity-60 ${active ? "border-azul bg-azul-claro text-azul" : "border-borde bg-white text-azul-oscuro"}`;

  return (
    <div className="flex flex-col gap-6">
      {onCancel ? (
        <button type="button" data-testid="crear-volver" onClick={onCancel} className="w-fit py-1 font-medium text-azul underline">
          Volver a la factura
        </button>
      ) : (
        <Link data-testid="crear-volver" href="/panel/facturas" className="w-fit py-1 font-medium text-azul underline">
          Volver a facturas
        </Link>
      )}
      <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">{editing ? "Editar borrador" : "Crear factura"}</h1>

      {error ? <ErrorMessage testId="crear-error">{error}</ErrorMessage> : null}
      {issuedId ? (
        <Link data-testid="crear-ir-factura" href={`/panel/facturas/${issuedId}`} className="w-fit py-1 font-medium text-azul underline">
          Ir a la factura
        </Link>
      ) : null}

      <section className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-5">
        <div role="group" aria-label="Tipo de factura" className="flex flex-col gap-2">
          <p className="font-semibold text-azul-oscuro">Tipo de factura</p>
          <div className="flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <button
                key={t}
                type="button"
                data-testid={`crear-tipo-${t}`}
                aria-pressed={effectiveType === t}
                disabled={editing || source === "order"}
                onClick={() => setType(t)}
                className={segment(effectiveType === t)}
              >
                {TYPE_LABEL[t]}
              </button>
            ))}
          </div>
        </div>

        {editing ? null : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div role="group" aria-label="¿Viene de una orden?" className="flex flex-col gap-2">
              <p className="font-semibold text-azul-oscuro">¿Viene de una orden?</p>
              <div className="flex gap-2">
                <button type="button" data-testid="crear-origen-orden" aria-pressed={source === "order"} onClick={() => setSource("order")} className={segment(source === "order")}>
                  Desde una orden
                </button>
                <button type="button" data-testid="crear-origen-blanco" aria-pressed={source === "blank"} onClick={() => setSource("blank")} className={segment(source === "blank")}>
                  En blanco
                </button>
              </div>
            </div>
            {source === "order" ? (
              <label className="flex flex-col gap-1.5 font-semibold text-azul-oscuro">
                Orden
                <select data-testid="crear-orden" value={orderId} onChange={(e) => setOrderId(e.target.value)} className="h-12 rounded-md border border-borde-campo bg-white px-3 font-normal">
                  <option value="">Elige una orden</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.number}, {o.customer}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field testId="crear-cliente" label="Cliente" value={name} onChange={(e) => setName(e.target.value)} />
          <Field testId="crear-celular" label="Celular" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Field testId="crear-correo" label="Correo" type="email" placeholder="Para enviar la factura" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-borde bg-white p-5">
        <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Detalle</h2>
        {lines.map((l, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-lg border border-borde p-3">
            <Field testId={`crear-linea-descripcion-${i}`} label="Descripción" value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Field testId={`crear-linea-cantidad-${i}`} label="Cantidad" inputMode="numeric" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
              <Field testId={`crear-linea-precio-${i}`} label="Precio" inputMode="decimal" value={l.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value })} />
            </div>
            <div className="flex items-center justify-between">
              <p className="text-gris">
                Total <span data-testid={`crear-linea-total-${i}`} className="font-semibold text-azul-oscuro">{pesos(lineTotal(l))}</span>
              </p>
              {lines.length > 1 ? (
                <button type="button" data-testid={`crear-linea-quitar-${i}`} onClick={() => setLines((rows) => rows.filter((_, k) => k !== i))} className="min-h-11 px-1 font-medium text-azul underline">
                  Quitar línea
                </button>
              ) : null}
            </div>
          </div>
        ))}
        <Button testId="crear-agregar-linea" variant="outline" className="self-start" onClick={() => setLines((rows) => [...rows, blankLine()])}>
          Agregar en blanco
        </Button>
        <p className="text-gris">Lo que agregues en blanco no cambia el inventario.</p>
      </section>

      <section data-testid="crear-garantia" className="flex flex-col gap-2 rounded-xl border border-borde bg-white p-5">
        <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Garantía</h2>
        <label className="flex min-h-11 items-center gap-3 text-azul-oscuro">
          <input
            data-testid="crear-garantia-incluir"
            type="checkbox"
            className="size-5"
            checked={included}
            disabled={!configured}
            onChange={(e) => setWarranty(e.target.checked)}
          />
          {TYPE_WARRANTY_LABEL[effectiveType]}
        </label>
        {configured ? (
          <p className="text-gris">Sus condiciones se editan en Ajustes.</p>
        ) : (
          <p data-testid="crear-garantia-sin-configurar" className="text-ocre">
            Configura la garantía en Ajustes para poder incluirla. Sin ella, la factura dice que se vende sin garantía.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-borde bg-white p-5">
        <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Total</h2>
        <div className="flex justify-between">
          <span className="text-gris">Subtotal</span>
          <span data-testid="crear-subtotal" className="font-semibold text-azul-oscuro">{pesos(subtotal)}</span>
        </div>
        <p data-testid="crear-nota-total" className="text-gris">
          {source === "order" && !editing
            ? "El descuento por evaluación y el total los calcula el servidor al guardar."
            : "El total lo calcula el servidor al guardar."}
        </p>
        <Field testId="crear-pago-hoy" label="Pago recibido hoy (RD$)" inputMode="decimal" placeholder="0" value={paidToday} onChange={(e) => setPaidToday(e.target.value)} />
        <Button testId="crear-emitir" loading={busy} onClick={() => void issue()}>
          Emitir factura
        </Button>
        <Button testId="crear-guardar" variant="outline" disabled={busy} onClick={() => void saveOnly()}>
          Guardar borrador
        </Button>
        <p className="text-gris">Al emitirla recibe un número y ya no se puede editar.</p>
      </section>
    </div>
  );
}
