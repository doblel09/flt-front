"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import {
  ApiError,
  createBankAccount,
  getBankAccounts,
  getBrands,
  getBusinessProfile,
  getRates,
  updateBankAccount,
  updateBusinessProfile,
  updateRates,
} from "@/lib/api/client";
import type { BankAccountDto, BrandDto } from "@/lib/api/types";
import { useSession } from "@/lib/auth/SessionProvider";
import { BrandsSection } from "./BrandsSection";
import { SettingsSection } from "./SettingsSection";
import { StartPointMap } from "./StartPointMap";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const NUMBER_ERROR = "Escribe un número de 0 en adelante.";
const WHOLE_ERROR = "Escribe un número entero de 1 en adelante.";
const WHOLE_OR_ZERO_ERROR = "Escribe un número entero de 0 en adelante.";
const REQUIRED = "Completa este dato.";

type RatesForm = { baseFee: string; perKmFee: string; coverageKm: string; bufferMinutes: string; latitude: number | null; longitude: number | null };
type BusinessForm = { name: string; email: string; phone: string; whatsApp: string; invoiceAddress: string };
type AccountRow = { key: string; id: string | null; bank: string; number: string; holder: string; removed: boolean; saved: { bank: string; number: string; holder: string } | null };

type Loaded = { rates: RatesForm; brands: BrandDto[]; business: BusinessForm | null; accounts: AccountRow[] | null };
type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Loaded };

const fromRates = (r: { baseFee: number; perKmFee: number; coverageKm: number; bufferMinutes: number; startLatitude: number | null; startLongitude: number | null }): RatesForm => ({
  baseFee: String(r.baseFee),
  perKmFee: String(r.perKmFee),
  coverageKm: String(r.coverageKm),
  bufferMinutes: String(r.bufferMinutes),
  latitude: r.startLatitude,
  longitude: r.startLongitude,
});

const fromBusiness = (p: { name: string; email: string | null; phone: string | null; whatsApp: string | null; invoiceAddress: string | null }): BusinessForm => ({
  name: p.name,
  email: p.email ?? "",
  phone: p.phone ?? "",
  whatsApp: p.whatsApp ?? "",
  invoiceAddress: p.invoiceAddress ?? "",
});

const fromAccount = (a: BankAccountDto): AccountRow => ({
  key: a.id,
  id: a.id,
  bank: a.bank,
  number: a.number,
  holder: a.holder,
  removed: false,
  saved: { bank: a.bank, number: a.number, holder: a.holder },
});

const orNull = (value: string) => (value.trim() === "" ? null : value.trim());

function parse(value: string): number | null {
  const text = value.trim().replace(",", ".");
  if (text === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

async function load(isAdmin: boolean): Promise<State> {
  try {
    const [rates, brands, business, accounts] = await Promise.all([
      getRates(),
      getBrands(),
      isAdmin ? getBusinessProfile() : Promise.resolve(null),
      isAdmin ? getBankAccounts() : Promise.resolve(null),
    ]);
    return {
      kind: "ready",
      data: {
        rates: fromRates(rates),
        brands,
        business: business ? fromBusiness(business) : null,
        accounts: accounts ? accounts.filter((a) => a.isActive).map(fromAccount) : null,
      },
    };
  } catch (e) {
    return { kind: "error", message: e instanceof ApiError ? e.message : GENERIC };
  }
}

/**
 * Las secciones de Ajustes del 007 (diseño panel-ajustes): datos del negocio, visitas y tarifas, marcas y cuentas
 * bancarias. Un solo «Guardar cambios». El técnico solo ve tarifas y marcas; el servidor también lo exige.
 */
export function SettingsView() {
  const { user } = useSession();
  const isAdmin = user?.role === "Administrator";
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    void load(isAdmin).then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  if (state.kind === "loading")
    return (
      <p data-testid="ajustes-cargando" role="status" className="text-gris">
        Cargando ajustes…
      </p>
    );

  if (state.kind === "error")
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="ajustes-error">{state.message}</ErrorMessage>
        <Button
          testId="ajustes-reintentar"
          onClick={() => {
            setState({ kind: "loading" });
            void load(isAdmin).then(setState);
          }}
        >
          Reintentar
        </Button>
      </div>
    );

  return <Form initial={state.data} isAdmin={isAdmin} />;
}

function Form({ initial, isAdmin }: { initial: Loaded; isAdmin: boolean }) {
  const [rates, setRates] = useState(initial.rates);
  const [business, setBusiness] = useState(initial.business);
  const [accounts, setAccounts] = useState(initial.accounts);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [created, setCreated] = useState(0);

  const hasPoint = rates.latitude !== null && rates.longitude !== null;
  const setRate = (field: keyof RatesForm) => (e: { target: { value: string } }) => setRates((r) => ({ ...r, [field]: e.target.value }));
  const setBiz = (field: keyof BusinessForm) => (e: { target: { value: string } }) => setBusiness((b) => (b ? { ...b, [field]: e.target.value } : b));
  const setRow = (rowKey: string, patch: Partial<AccountRow>) => setAccounts((rows) => rows?.map((r) => (r.key === rowKey ? { ...r, ...patch } : r)) ?? rows);

  function validate(): Record<string, string> {
    const found: Record<string, string> = {};
    const base = parse(rates.baseFee);
    const perKm = parse(rates.perKmFee);
    const coverage = parse(rates.coverageKm);
    const buffer = parse(rates.bufferMinutes);
    if (base === null || base < 0) found["tarifas-base"] = NUMBER_ERROR;
    if (perKm === null || perKm < 0) found["tarifas-km"] = NUMBER_ERROR;
    if (coverage === null || !Number.isInteger(coverage) || coverage < 1) found["tarifas-cobertura"] = WHOLE_ERROR;
    if (buffer === null || !Number.isInteger(buffer) || buffer < 0) found["tarifas-margen"] = WHOLE_OR_ZERO_ERROR;

    for (const row of accounts ?? []) {
      if (row.removed || row.id) continue;
      const empty = !row.bank.trim() && !row.number.trim() && !row.holder.trim();
      if (empty) continue; // una fila nueva que quedó vacía no se guarda
      if (!row.bank.trim()) found[`cuentas-banco-${row.key}`] = REQUIRED;
      if (!row.number.trim()) found[`cuentas-numero-${row.key}`] = REQUIRED;
      if (!row.holder.trim()) found[`cuentas-titular-${row.key}`] = REQUIRED;
    }
    return found;
  }

  async function save() {
    setNotice(false);
    setSaveError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    let step: "negocio" | "tarifas" | "cuentas" = "negocio";
    try {
      if (isAdmin && business) {
        const saved = await updateBusinessProfile({
          name: business.name.trim(),
          email: orNull(business.email),
          phone: orNull(business.phone),
          whatsApp: orNull(business.whatsApp),
          invoiceAddress: orNull(business.invoiceAddress),
        });
        setBusiness(fromBusiness(saved));
      }

      step = "tarifas";
      const savedRates = await updateRates({
        baseFee: parse(rates.baseFee)!,
        perKmFee: parse(rates.perKmFee)!,
        coverageKm: parse(rates.coverageKm)!,
        bufferMinutes: parse(rates.bufferMinutes)!,
        startLatitude: rates.latitude,
        startLongitude: rates.longitude,
      });
      setRates(fromRates(savedRates));

      if (isAdmin && accounts) {
        step = "cuentas";
        const next: AccountRow[] = [];
        for (const row of accounts) {
          const body = { bank: row.bank.trim(), number: row.number.trim(), holder: row.holder.trim() };
          if (row.removed) {
            if (row.id) await updateBankAccount(row.id, { ...body, isActive: false });
          } else if (!row.id) {
            if (body.bank || body.number || body.holder) next.push(fromAccount(await createBankAccount(body)));
          } else if (row.saved && (row.saved.bank !== body.bank || row.saved.number !== body.number || row.saved.holder !== body.holder)) {
            next.push(fromAccount(await updateBankAccount(row.id, { ...body, isActive: true })));
          } else {
            next.push(row);
          }
        }
        setAccounts(next);
      }
      setNotice(true);
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : GENERIC);
      if (e instanceof ApiError) setErrors(fieldErrors(step, e));
    } finally {
      setSaving(false);
    }
  }

  return (
    // «contents»: las secciones se reparten en las dos columnas de la página de Ajustes (desde 1024 px).
    <div className="contents">
      <div className="mb-6 flex break-inside-avoid flex-wrap items-center justify-between gap-3">
        <p className="text-gris">Los cambios se aplican al guardar.</p>
        <Button testId="ajustes-guardar" loading={saving} onClick={() => void save()}>
          Guardar cambios
        </Button>
      </div>

      {notice ? (
        <p data-testid="ajustes-guardado" role="status" className="mb-6 rounded-[10px] border border-verde bg-white px-5 py-3.5 font-semibold text-verde">
          Cambios guardados.
        </p>
      ) : null}
      {saveError ? <ErrorMessage testId="ajustes-error-guardar">{saveError}</ErrorMessage> : null}

      {isAdmin && business ? (
        <SettingsSection testId="negocio-seccion" title="Datos del negocio" note="Solo el administrador. La dirección aparece únicamente en la factura.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field testId="negocio-nombre" label="Nombre" value={business.name} onChange={setBiz("name")} error={errors["negocio-nombre"]} />
            <Field testId="negocio-correo" label="Correo" type="email" value={business.email} onChange={setBiz("email")} error={errors["negocio-correo"]} />
            <Field testId="negocio-telefono" label="Teléfono" type="tel" value={business.phone} onChange={setBiz("phone")} error={errors["negocio-telefono"]} />
            <Field testId="negocio-whatsapp" label="WhatsApp" type="tel" value={business.whatsApp} onChange={setBiz("whatsApp")} error={errors["negocio-whatsapp"]} />
          </div>
          <div className="mt-4">
            <Field testId="negocio-direccion" label="Dirección en la factura" value={business.invoiceAddress} onChange={setBiz("invoiceAddress")} error={errors["negocio-direccion"]} />
          </div>
        </SettingsSection>
      ) : null}

      <SettingsSection testId="tarifas-seccion" title="Visitas y tarifas" note="Técnico y administrador. El cliente nunca ve el punto de partida.">
        <StartPointMap
          latitude={rates.latitude}
          longitude={rates.longitude}
          onChange={(latitude, longitude) => setRates((r) => ({ ...r, latitude, longitude }))}
        />
        <p className="mb-4 mt-2 text-gris">Mueve el mapa para marcar desde dónde sale el técnico.</p>
        {hasPoint ? null : (
          <p data-testid="tarifas-sin-punto" role="status" className="mb-4 rounded-lg border border-ocre bg-white px-4 py-3 text-ocre">
            Todavía no hay punto de partida: no se ofrecen visitas.
          </p>
        )}
        {errors["tarifas-punto"] ? (
          <p data-testid="tarifas-punto-error" className="mb-4 text-sm text-rojo">
            {errors["tarifas-punto"]}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field testId="tarifas-base" label="Tarifa base de evaluación, RD$" type="number" inputMode="decimal" min={0} step="any" value={rates.baseFee} onChange={setRate("baseFee")} error={errors["tarifas-base"]} />
          <Field testId="tarifas-km" label="Tarifa por kilómetro, RD$" type="number" inputMode="decimal" min={0} step="any" value={rates.perKmFee} onChange={setRate("perKmFee")} error={errors["tarifas-km"]} />
          <Field testId="tarifas-cobertura" label="Cobertura, km" type="number" inputMode="numeric" min={1} value={rates.coverageKm} onChange={setRate("coverageKm")} error={errors["tarifas-cobertura"]} />
          <Field testId="tarifas-margen" label="Margen entre visitas, min" type="number" inputMode="numeric" min={0} value={rates.bufferMinutes} onChange={setRate("bufferMinutes")} error={errors["tarifas-margen"]} />
        </div>
      </SettingsSection>

      <BrandsSection initial={initial.brands} />

      {isAdmin && accounts ? (
        <SettingsSection testId="cuentas-seccion" title="Cuentas bancarias" note="Solo el administrador. El cliente las ve si paga por transferencia.">
          <div className="flex flex-col gap-5">
            {accounts
              .filter((row) => !row.removed)
              .map((row) => (
                <div key={row.key} data-testid={`cuentas-fila-${row.key}`} className="flex flex-col gap-3 rounded-xl border border-borde bg-white p-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field testId={`cuentas-banco-${row.key}`} label="Banco" value={row.bank} onChange={(e) => setRow(row.key, { bank: e.target.value })} error={errors[`cuentas-banco-${row.key}`]} />
                    <Field testId={`cuentas-numero-${row.key}`} label="Número de cuenta" value={row.number} onChange={(e) => setRow(row.key, { number: e.target.value })} error={errors[`cuentas-numero-${row.key}`]} />
                    <Field testId={`cuentas-titular-${row.key}`} label="Titular" value={row.holder} onChange={(e) => setRow(row.key, { holder: e.target.value })} error={errors[`cuentas-titular-${row.key}`]} />
                  </div>
                  <button
                    type="button"
                    data-testid={`cuentas-quitar-${row.key}`}
                    onClick={() => (row.id ? setRow(row.key, { removed: true }) : setAccounts((rows) => rows?.filter((r) => r.key !== row.key) ?? rows))}
                    className="min-h-11 self-start rounded-md px-1 font-medium text-azul underline focus-visible:outline-2 focus-visible:outline-azul"
                  >
                    Quitar cuenta
                  </button>
                </div>
              ))}
            <Button
              testId="cuentas-agregar"
              variant="outline"
              className="self-start"
              onClick={() => {
                const next = created + 1;
                setCreated(next);
                setAccounts((rows) => [...(rows ?? []), { key: `nueva-${next}`, id: null, bank: "", number: "", holder: "", removed: false, saved: null }]);
              }}
            >
              Agregar cuenta
            </Button>
          </div>
        </SettingsSection>
      ) : null}
    </div>
  );
}

/** Marca en su campo lo que el servidor rechazó (su `data.fields`), según la sección que se estaba guardando. */
function fieldErrors(step: "negocio" | "tarifas" | "cuentas", error: ApiError): Record<string, string> {
  const fields = (error.data as { fields?: string[] } | undefined)?.fields ?? [];
  const names: Record<string, Record<string, string>> = {
    negocio: { name: "negocio-nombre", email: "negocio-correo", phone: "negocio-telefono", whatsApp: "negocio-whatsapp", invoiceAddress: "negocio-direccion" },
    tarifas: { baseFee: "tarifas-base", perKmFee: "tarifas-km", coverageKm: "tarifas-cobertura", bufferMinutes: "tarifas-margen", startLatitude: "tarifas-punto", startLongitude: "tarifas-punto" },
    cuentas: {},
  };
  const result: Record<string, string> = {};
  for (const field of fields) {
    const id = names[step][field];
    if (id) result[id] = id === "tarifas-punto" ? "Revisa el punto de partida." : "Revisa este dato.";
  }
  return result;
}
