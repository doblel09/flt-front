"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { LinkButton } from "@/components/ui/LinkButton";
import { ApiError, quoteVisit } from "@/lib/api/client";
import type { VisitQuoteDto } from "@/lib/api/types";
import { whatsAppLink } from "@/lib/visits/whatsapp";

// Leaflet necesita el navegador: el mapa se carga ya montado, como en Ajustes.
const PointMap = dynamic(() => import("@/components/settings/StartPointMap").then((m) => m.StartPointMap), { ssr: false });

export type VisitLocation = { address: string; city: string; references: string; latitude: number; longitude: number; quote: VisitQuoteDto };

/** Lo que se espera tras mover el mapa antes de preguntar la distancia: no se pregunta en cada arrastre. */
export const QUOTE_DELAY_MS = 400;

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const GEO_FAILED = "No pudimos obtener tu ubicación. Mueve el mapa hasta tu puerta.";

type Point = { latitude: number; longitude: number };
type Distance = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; quote: VisitQuoteDto };

/**
 * Dirección y ubicación de la visita (009, diseño reparar-2-ubicacion y reparar-2-fuera-de-zona).
 * Al marcar el punto pregunta la distancia al servidor. Hasta la cobertura deja continuar; más lejos ofrece WhatsApp.
 * Si no se puede medir, también deja continuar: el técnico coordina con el cliente (TAR-06).
 */
export function LocationStep({ onContinue, initial }: { onContinue: (location: VisitLocation) => void; /** Lo que ya se llenó, al volver a este paso. */ initial?: VisitLocation | null }) {
  const [address, setAddress] = useState(initial?.address ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [references, setReferences] = useState(initial?.references ?? "");
  const [point, setPoint] = useState<Point | null>(initial ? { latitude: initial.latitude, longitude: initial.longitude } : null);
  const [distance, setDistance] = useState<Distance>(initial ? { kind: "loading" } : { kind: "idle" });
  const [dismissed, setDismissed] = useState(false);
  const [errors, setErrors] = useState<{ address?: string; city?: string; point?: string }>({});
  const [geoError, setGeoError] = useState<string | null>(null);

  // Cada punto nuevo pregunta su cobro; una respuesta de un punto anterior se descarta.
  useEffect(() => {
    if (!point) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      quoteVisit(point.latitude, point.longitude).then(
        (quote) => {
          if (cancelled) return;
          setDistance({ kind: "ready", quote });
          setDismissed(false);
        },
        (e: unknown) => {
          if (!cancelled) setDistance({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC });
        },
      );
    }, QUOTE_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [point]);

  const movePoint = (latitude: number, longitude: number) => {
    setDistance({ kind: "loading" });
    setPoint({ latitude, longitude });
    setErrors((current) => ({ ...current, point: undefined }));
    setGeoError(null);
  };

  const useMyLocation = () => {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) return setGeoError(GEO_FAILED);
    navigator.geolocation.getCurrentPosition(
      (position) => movePoint(position.coords.latitude, position.coords.longitude),
      () => setGeoError(GEO_FAILED),
    );
  };

  const quote = distance.kind === "ready" ? distance.quote : null;
  const outOfZone = quote?.status === "OutOfZone" && !dismissed;

  const next = () => {
    const found = {
      address: address.trim() ? undefined : "Escribe la dirección de la visita.",
      city: city.trim() ? undefined : "Escribe tu ciudad.",
      point: point ? undefined : "Marca en el mapa el punto de la visita.",
    };
    setErrors(found);
    if (found.address || found.city || found.point || !point || !quote) return;
    onContinue({ address: address.trim(), city: city.trim(), references: references.trim(), latitude: point.latitude, longitude: point.longitude, quote });
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">¿Dónde es la visita?</h1>
        <p className="mt-2 text-gris">{outOfZone ? "Mueve el mapa hasta que el marcador quede en tu puerta." : "Con esto calculamos la distancia y llegamos sin perdernos."}</p>
      </div>

      {/* Oculto, no quitado: lo escrito se conserva al cambiar la ubicación. */}
      <div hidden={outOfZone} className="flex flex-col gap-5">
        <Field testId="ubicacion-direccion" label="Dirección" placeholder="Calle, número, edificio y apartamento" autoComplete="street-address" value={address} error={errors.address} onChange={(e) => { setAddress(e.target.value); setErrors((c) => ({ ...c, address: undefined })); }} />
        <Field testId="ubicacion-ciudad" label="Ciudad" placeholder="Escribe tu ciudad" autoComplete="address-level2" value={city} error={errors.city} onChange={(e) => { setCity(e.target.value); setErrors((c) => ({ ...c, city: undefined })); }} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ubicacion-referencias" className="font-semibold text-azul-oscuro">
            Referencias <span className="font-normal text-gris">(opcional)</span>
          </label>
          <textarea
            id="ubicacion-referencias"
            data-testid="ubicacion-referencias"
            rows={3}
            placeholder="Ejemplo: portón negro, frente al parque"
            value={references}
            onChange={(e) => setReferences(e.target.value)}
            className="w-full rounded-md border border-borde-campo bg-white px-3.5 py-3 text-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul"
          />
        </div>
        <div>
          <h2 className="font-semibold text-azul-oscuro">Ubicación en el mapa</h2>
          <p className="text-gris">Mueve el mapa hasta que el marcador quede en tu puerta.</p>
        </div>
      </div>

      <PointMap
        latitude={point?.latitude ?? null}
        longitude={point?.longitude ?? null}
        onChange={movePoint}
        testIdPrefix="ubicacion-mapa"
        ariaLabel="Mapa para marcar la puerta de la visita. Con el mapa enfocado, mueve el punto con las flechas del teclado."
        caption={null}
        heightClass={outOfZone ? "h-[320px]" : "h-[230px]"}
      />
      {errors.point ? (
        <p data-testid="ubicacion-mapa-error" className="-mt-3 text-sm text-rojo">
          {errors.point}
        </p>
      ) : null}

      {outOfZone && quote ? (
        <OutOfZone quote={quote} point={point!} onChange={() => setDismissed(true)} />
      ) : (
        <>
          <Button testId="ubicacion-mi-ubicacion" variant="outline" onClick={useMyLocation}>
            Usar mi ubicación actual
          </Button>
          {geoError ? (
            <p data-testid="ubicacion-mi-ubicacion-error" role="alert" className="-mt-3 text-sm text-rojo">
              {geoError}
            </p>
          ) : null}

          <DistanceStatus distance={distance} />

          <Button testId="ubicacion-continuar" disabled={distance.kind === "loading"} onClick={next}>
            Continuar
          </Button>
        </>
      )}
    </div>
  );
}

function DistanceStatus({ distance }: { distance: Distance }) {
  if (distance.kind === "idle") return null;
  if (distance.kind === "loading")
    return (
      <p data-testid="ubicacion-estado" role="status" className="text-gris">
        Calculando la distancia…
      </p>
    );
  if (distance.kind === "error")
    return (
      <p data-testid="ubicacion-estado-error" role="alert" className="font-semibold text-rojo">
        {distance.message}
      </p>
    );

  if (distance.quote.status === "Unavailable")
    return (
      <p data-testid="ubicacion-estado" role="status" className="font-semibold text-ocre">
        No pudimos calcular la distancia. Puedes continuar: el técnico coordinará contigo la visita.
      </p>
    );
  return (
    <p data-testid="ubicacion-estado" role="status" className="font-semibold text-verde">
      Llegamos a tu zona. Estás a {distance.quote.distanceKm.toFixed(1)} km.
    </p>
  );
}

function OutOfZone({ quote, point, onChange }: { quote: VisitQuoteDto; point: Point; onChange: () => void }) {
  const link = whatsAppLink(quote.whatsApp, point.latitude, point.longitude);
  return (
    <section data-testid="ubicacion-fuera-de-zona" className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-5">
      <h2 className="font-titulo text-xl font-semibold text-azul-oscuro">Estás a más de {quote.coverageKm} km</h2>
      <p className="text-gris">Para esta zona coordinamos por WhatsApp. El mensaje ya lleva tu servicio y tu ubicación.</p>
      {link ? (
        <a
          data-testid="ubicacion-whatsapp"
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[52px] items-center justify-center rounded-md bg-verde px-5 py-2 font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
        >
          Escribir por WhatsApp
        </a>
      ) : (
        <p data-testid="ubicacion-sin-whatsapp" className="font-semibold text-ocre">
          El negocio aún no publicó su número de WhatsApp.
        </p>
      )}
      <LinkButton testId="ubicacion-cambiar" className="self-center" onClick={onChange}>
        Cambiar la ubicación
      </LinkButton>
    </section>
  );
}
