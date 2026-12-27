"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ResponsiveList } from "@/components/panel/ResponsiveList";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { StartPointMap } from "@/components/settings/StartPointMap";
import { Field } from "@/components/ui/Field";
import { ApiError, createPickupPoint, getPickupAvailability, getPickupPoints, updatePickupPoint } from "@/lib/api/client";
import type { PickupPointDto } from "@/lib/api/types";
import { useSession } from "@/lib/auth/SessionProvider";
import { dayLabel, describeBlocks } from "@/lib/availability/blocks";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const LIMITS = { name: 80, address: 200 };

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; points: PickupPointDto[] };
type Form = { id: string | null; name: string; address: string; capacity: string; isActive: boolean; latitude: number | null; longitude: number | null };
type FieldErrors = { name?: string; address?: string; capacity?: string; location?: string };

const LOCATION_ERROR = "Falta la ubicación. Marca el punto en el mapa.";
const emptyForm: Form = { id: null, name: "", address: "", capacity: "", isActive: true, latitude: null, longitude: null };

/** Campos que el servidor rechazó (`data.fields`) → su texto en el formulario. */
function serverFieldErrors(e: unknown): FieldErrors {
  const fields = e instanceof ApiError && typeof e.data === "object" && e.data !== null ? (e.data as { fields?: unknown }).fields : undefined;
  if (!Array.isArray(fields)) return {};
  return {
    ...(fields.includes("name") ? { name: "Escribe el nombre." } : {}),
    ...(fields.includes("address") ? { address: "Escribe la dirección." } : {}),
    ...(fields.includes("hourlyCapacity") ? { capacity: "Escribe un cupo de 1 o más." } : {}),
    ...(fields.includes("latitude") || fields.includes("longitude") ? { location: LOCATION_ERROR } : {}),
  };
}

function check(form: Form): FieldErrors {
  const capacity = Number(form.capacity);
  return {
    ...(form.name.trim() === "" || form.name.trim().length > LIMITS.name ? { name: `Escribe el nombre, de hasta ${LIMITS.name} letras.` } : {}),
    ...(form.address.trim() === "" || form.address.trim().length > LIMITS.address ? { address: `Escribe la dirección, de hasta ${LIMITS.address} letras.` } : {}),
    ...(form.capacity.trim() === "" || !Number.isInteger(capacity) || capacity < 1 ? { capacity: "Escribe un cupo de 1 o más." } : {}),
    ...(form.latitude === null || form.longitude === null ? { location: LOCATION_ERROR } : {}),
  };
}

/** Puntos de recogida (024, diseño panel-puntos-recogida): el administrador los crea; el vendedor publica sus horas en Disponibilidad. */
export function PickupPointsView() {
  const { user } = useSession();
  const isAdmin = user?.role === "Administrator";
  const [state, setState] = useState<Load>({ kind: "loading" });
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = () => {
    setState({ kind: "loading" });
    getPickupPoints().then(
      (points) => setState({ kind: "ready", points }),
      (e) => setState({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC }),
    );
  };

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    getPickupPoints().then(
      (points) => !cancelled && setState({ kind: "ready", points }),
      (e) => !cancelled && setState({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC }),
    );
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  if (!user) return null;
  if (!isAdmin)
    return (
      <div data-testid="panel-sin-permiso" role="alert" className="rounded-lg border border-ocre bg-white px-4 py-3 text-ocre">
        No tienes permiso para ver esta área.
      </div>
    );

  const open = (next: Form) => {
    setForm(next);
    setErrors({});
    setFormError(null);
    setNotice(null);
  };

  const edit = (point: PickupPointDto) => open({ id: point.id, name: point.name, address: point.address, capacity: String(point.hourlyCapacity), isActive: point.isActive, latitude: point.latitude, longitude: point.longitude });

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    const found = check(form);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0 || form.latitude === null || form.longitude === null) return;

    setBusy(true);
    try {
      const body = { name: form.name.trim(), address: form.address.trim(), hourlyCapacity: Number(form.capacity), latitude: form.latitude, longitude: form.longitude };
      const saved = form.id ? await updatePickupPoint(form.id, { ...body, isActive: form.isActive }) : await createPickupPoint(body);
      setState((current) =>
        current.kind !== "ready"
          ? current
          : { kind: "ready", points: (form.id ? current.points.map((p) => (p.id === saved.id ? saved : p)) : [...current.points, saved]).sort((a, b) => a.name.localeCompare(b.name, "es")) },
      );
      setForm(null);
      setNotice("Punto guardado.");
    } catch (e) {
      setErrors(serverFieldErrors(e));
      setFormError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 data-testid="puntos-titulo" className="font-titulo text-3xl font-bold text-azul-oscuro">
            Puntos de recogida
          </h1>
          <p className="mt-1 text-gris">El administrador crea los puntos. El vendedor publica sus horas.</p>
        </div>
        <Button testId="puntos-agregar" onClick={() => open(emptyForm)}>
          Agregar punto
        </Button>
      </div>

      {notice ? (
        <p data-testid="puntos-aviso" role="status" className="rounded-[10px] border border-verde bg-white px-5 py-3.5 font-semibold text-verde">
          {notice}
        </p>
      ) : null}

      {form ? (
        <form data-testid="puntos-formulario" onSubmit={(e) => void save(e)} noValidate className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-5">
          <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">{form.id ? "Editar punto" : "Agregar punto"}</h2>
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-8">
          <div className="flex flex-col gap-4">
          <Field testId="puntos-nombre" label="Nombre" value={form.name} error={errors.name} maxLength={LIMITS.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Field testId="puntos-direccion" label="Dirección" value={form.address} error={errors.address} maxLength={LIMITS.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <Field
            testId="puntos-cupo-campo"
            label="Cupo por hora (órdenes)"
            type="number"
            inputMode="numeric"
            min={1}
            value={form.capacity}
            error={errors.capacity}
            onChange={(e) => setForm({ ...form, capacity: e.target.value })}
          />
          {form.id ? (
            <label className="flex min-h-11 items-center gap-3 font-semibold text-azul-oscuro">
              <input type="checkbox" data-testid="puntos-activo" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="size-5" />
              Activo: el cliente puede elegirlo
            </label>
          ) : null}
          </div>
          <LocationField form={form} error={errors.location} onChange={(latitude, longitude) => { setForm({ ...form, latitude, longitude }); setErrors((c) => ({ ...c, location: undefined })); }} />
          </div>
          {formError ? <ErrorMessage testId="puntos-formulario-error">{formError}</ErrorMessage> : null}
          <div className="flex flex-wrap gap-3">
            <Button testId="puntos-guardar" loading={busy} onClick={() => undefined} type="submit">
              Guardar
            </Button>
            <Button testId="puntos-cancelar" variant="outline" onClick={() => setForm(null)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : null}

      {state.kind === "loading" ? (
        <p data-testid="puntos-cargando" role="status" className="text-gris">
          Cargando puntos de recogida…
        </p>
      ) : null}

      {state.kind === "error" ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorMessage testId="puntos-error">{state.message}</ErrorMessage>
          <Button testId="puntos-reintentar" onClick={reload}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {state.kind === "ready" && state.points.length === 0 ? (
        <p data-testid="puntos-vacio" className="rounded-lg border border-borde bg-white p-4 text-gris">
          Aún no hay puntos de recogida. Agrega el primero.
        </p>
      ) : null}

      {state.kind === "ready" && state.points.length > 0 ? (
        <ResponsiveList
          label="Puntos de recogida"
          items={state.points}
          getKey={(point) => point.id}
          rowTestId={(point) => `puntos-punto-${point.id}`}
          columns={[
            {
              key: "point",
              header: "Punto",
              cell: (point) => (
                <>
                  {point.name}
                  <div className="font-normal text-gris">{point.address}</div>
                  <MissingLocation point={point} />
                </>
              ),
            },
            { key: "state", header: "Estado", cell: (point) => <PointState point={point} /> },
            { key: "hours", header: "Próximas horas", cell: (point) => <PointHours id={point.id} /> },
            { key: "capacity", header: "Cupo por hora", cell: (point) => <PointCapacity point={point} /> },
            { key: "actions", header: "Acciones", cell: (point) => <PointActions point={point} onEdit={() => edit(point)} /> },
          ]}
          card={(point) => (
            <div>
              <div className="flex justify-between gap-3">
                <h2 className="text-lg font-semibold text-azul-oscuro">{point.name}</h2>
                <PointState point={point} />
              </div>
              <p className="mt-1.5 text-gris">{point.address}</p>
              <MissingLocation point={point} />
              <div className="mb-4" />
              <dl className="border-t border-borde">
                <div className="flex flex-wrap justify-between gap-x-5 gap-y-0.5 border-b border-borde py-3">
                  <dt className="text-gris">Próximas horas</dt>
                  <dd className="m-0 text-right"><PointHours id={point.id} /></dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-5 gap-y-0.5 border-b border-borde py-3">
                  <dt className="text-gris">Cupo por hora</dt>
                  <dd className="m-0 text-right"><PointCapacity point={point} /></dd>
                </div>
              </dl>
              <div className="mt-[18px]"><PointActions point={point} onEdit={() => edit(point)} stacked /></div>
            </div>
          )}
        />
      ) : null}
    </div>
  );
}

type Hours = { kind: "loading" } | { kind: "error" } | { kind: "ready"; text: string };

function PointHours({ id }: { id: string }) {
  const [hours, setHours] = useState<Hours>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    getPickupAvailability(id).then(
      (calendar) => {
        const next = calendar.days.find((d) => d.blocks.length > 0);
        if (!cancelled) setHours({ kind: "ready", text: next ? `${dayLabel(next.date)}, ${describeBlocks(next.blocks)}` : "Sin horas publicadas" });
      },
      () => !cancelled && setHours({ kind: "error" }),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  return <span data-testid={`puntos-horas-${id}`}>{hours.kind === "loading" ? "Cargando…" : hours.kind === "error" ? "No se pudieron cargar las horas." : hours.text}</span>;
}

const hasLocation = (point: PickupPointDto) => point.latitude !== null && point.longitude !== null;

/** TIE-08: el punto viejo sin ubicación avisa en la lista hasta que se marque. */
function MissingLocation({ point }: { point: PickupPointDto }) {
  if (hasLocation(point)) return null;
  return (
    <div data-testid={`puntos-sin-ubicacion-${point.id}`} className="mt-1.5 flex items-center gap-1.5 font-semibold text-ocre">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
        <path d="M12 3l10 18H2z" />
        <path d="M12 10v5M12 18v.5" />
      </svg>
      Falta la ubicación
    </div>
  );
}

function LocationField({ form, error, onChange }: { form: Form; error?: string; onChange: (latitude: number, longitude: number) => void }) {
  return (
    <div className="flex flex-col">
      <span id="puntos-mapa-etiqueta" className="font-semibold text-azul-oscuro">
        Ubicación en el mapa
      </span>
      <p className="mb-2 text-gris">Marca el punto en el mapa</p>
      <StartPointMap
        latitude={form.latitude}
        longitude={form.longitude}
        onChange={onChange}
        testIdPrefix="puntos-mapa"
        ariaLabel="Mapa para marcar la ubicación del punto. Con el mapa enfocado, mueve el punto con las flechas del teclado."
        caption={(lat, lng) => (lat !== null && lng !== null ? `Ubicación: ${lat.toFixed(6)}, ${lng.toFixed(6)}` : "")}
        heightClass="h-[260px] lg:h-[320px]"
        tapToMark
        largeZoom
        emptyHint="Mueve el mapa o tócalo para marcar el punto"
        invalid={Boolean(error)}
        describedBy={error ? "puntos-ubicacion-error" : undefined}
      />
      {error ? (
        <p id="puntos-ubicacion-error" data-testid="puntos-ubicacion-error" role="alert" className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-rojo">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
            <path d="M12 3l10 18H2z" />
            <path d="M12 10v5M12 18v.5" />
          </svg>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function PointState({ point }: { point: PickupPointDto }) {
  return (
    <span data-testid={`puntos-estado-${point.id}`} className={`font-semibold ${point.isActive ? "text-verde" : "text-gris"}`}>
      {point.isActive ? "Activo" : "Inactivo"}
    </span>
  );
}

function PointCapacity({ point }: { point: PickupPointDto }) {
  return (
    <span data-testid={`puntos-cupo-${point.id}`}>
      {point.hourlyCapacity} {point.hourlyCapacity === 1 ? "orden" : "órdenes"}
    </span>
  );
}

function PointActions({ point, onEdit, stacked = false }: { point: PickupPointDto; onEdit: () => void; stacked?: boolean }) {
  return (
    <div className={`flex gap-2 ${stacked ? "flex-col min-[480px]:flex-row" : "flex-wrap"}`}>
      <Link
        href={`/panel/disponibilidad?punto=${point.id}`}
        data-testid={`puntos-publicar-${point.id}`}
        className="inline-flex min-h-[52px] items-center justify-center rounded-md border border-azul bg-white px-5 py-2 font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
      >
        Publicar horas
      </Link>
      <Button testId={`puntos-editar-${point.id}`} variant="outline" onClick={onEdit}>
        {hasLocation(point) ? "Editar punto" : "Editar y marcar ubicación"}
      </Button>
    </div>
  );
}
