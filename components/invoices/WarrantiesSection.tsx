"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, getWarranties, updateWarranties } from "@/lib/api/client";
import type { InvoiceType, WarrantyDto } from "@/lib/api/types";
import { SettingsSection } from "@/components/settings/SettingsSection";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const DAYS_ERROR = "Escribe un número entero de 1 en adelante, o déjalo vacío.";

type Row = { type: InvoiceType; title: string; days: string; usedDays: string; coverage: string; exclusions: string };
type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; rows: Row[] };

const toRows = (list: WarrantyDto[]): Row[] =>
  list.map((w) => ({
    type: w.type,
    title: w.title,
    days: w.days === null ? "" : String(w.days),
    usedDays: w.usedDays === null ? "" : String(w.usedDays),
    coverage: w.coverage ?? "",
    exclusions: w.exclusions ?? "",
  }));

/** Devuelve null si está vacío, NaN si no es un entero positivo. */
function parseDays(value: string): number | null {
  const text = value.trim();
  if (text === "") return null;
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 ? n : Number.NaN;
}

/** Garantías en Ajustes (015, diseño panel-ajustes): una tarjeta por tipo de factura. Editarlas no cambia facturas emitidas. */
export function WarrantiesSection() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getWarranties().then(
      (list) => {
        if (!cancelled) setState({ kind: "ready", rows: toRows(list) });
      },
      (e: unknown) => {
        if (!cancelled) setState({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const wrap = (children: React.ReactNode) => (
    <SettingsSection testId="garantias-seccion" title="Garantías" note="Cada área edita las suyas. No cambian las facturas ya emitidas.">
      {children}
    </SettingsSection>
  );

  if (state.kind === "loading")
    return wrap(
      <p data-testid="garantias-cargando" role="status" className="text-gris">
        Cargando garantías…
      </p>,
    );

  if (state.kind === "error")
    return wrap(
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="garantias-error">{state.message}</ErrorMessage>
        <Button testId="garantias-reintentar" onClick={() => { setState({ kind: "loading" }); setAttempt((n) => n + 1); }}>
          Reintentar
        </Button>
      </div>,
    );

  const { rows } = state;
  const setRow = (type: InvoiceType, patch: Partial<Row>) =>
    setState({ kind: "ready", rows: rows.map((r) => (r.type === type ? { ...r, ...patch } : r)) });

  async function save() {
    setNotice(false);
    setSaveError(null);
    const found: Record<string, string> = {};
    for (const r of rows) {
      if (Number.isNaN(parseDays(r.days))) found[`garantias-dias-${r.type}`] = DAYS_ERROR;
      if (r.type === "Electronics" && Number.isNaN(parseDays(r.usedDays))) found[`garantias-dias-usados-${r.type}`] = DAYS_ERROR;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const saved = await updateWarranties(
        rows.map((r) => ({
          type: r.type,
          days: parseDays(r.days),
          usedDays: r.type === "Electronics" ? parseDays(r.usedDays) : null,
          coverage: r.coverage.trim() || null,
          exclusions: r.exclusions.trim() || null,
        })),
      );
      setState({ kind: "ready", rows: toRows(saved) });
      setNotice(true);
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setSaving(false);
    }
  }

  return wrap(
    <div className="flex flex-col gap-5">
      {rows.map((r) => (
        <div key={r.type} data-testid={`garantias-tarjeta-${r.type}`} className="flex flex-col gap-3 rounded-xl border border-borde bg-white p-4">
          <h3 className="font-titulo font-semibold text-azul-oscuro">{r.title}</h3>
          <Field testId={`garantias-dias-${r.type}`} label={r.type === "Electronics" ? "Duración para nuevos, en días" : "Duración, en días"} type="text" inputMode="numeric" value={r.days} error={errors[`garantias-dias-${r.type}`]} onChange={(e) => setRow(r.type, { days: e.target.value })} />
          {r.type === "Electronics" ? (
            <Field testId={`garantias-dias-usados-${r.type}`} label="Duración para usados, en días" type="text" inputMode="numeric" value={r.usedDays} error={errors[`garantias-dias-usados-${r.type}`]} onChange={(e) => setRow(r.type, { usedDays: e.target.value })} />
          ) : null}
          <TextArea testId={`garantias-cobertura-${r.type}`} label="Cobertura" placeholder={r.type === "Electronics" ? "Política para nuevos y para usados" : "Qué cubre"} value={r.coverage} onChange={(v) => setRow(r.type, { coverage: v })} />
          <TextArea testId={`garantias-exclusiones-${r.type}`} label="Exclusiones" placeholder="Qué la anula" value={r.exclusions} onChange={(v) => setRow(r.type, { exclusions: v })} />
        </div>
      ))}
      {notice ? (
        <p data-testid="garantias-guardado" role="status" className="rounded-[10px] border border-verde bg-white px-5 py-3.5 font-semibold text-verde">
          Garantías guardadas.
        </p>
      ) : null}
      {saveError ? <ErrorMessage testId="garantias-error-guardar">{saveError}</ErrorMessage> : null}
      <Button testId="garantias-guardar" loading={saving} className="self-start" onClick={() => void save()}>
        Guardar garantías
      </Button>
    </div>,
  );
}

function TextArea({ testId, label, placeholder, value, onChange }: { testId: string; label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5 font-semibold text-azul-oscuro">
      {label}
      <textarea
        data-testid={testId}
        rows={3}
        maxLength={1000}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-borde-campo bg-white px-3.5 py-2 font-normal text-azul-oscuro focus-visible:outline-2 focus-visible:outline-azul"
      />
    </label>
  );
}
