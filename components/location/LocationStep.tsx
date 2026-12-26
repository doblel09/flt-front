"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { LinkButton } from "@/components/ui/LinkButton";
import { ApiError, quoteVisit } from "@/lib/api/client";
import type { VisitQuoteDto } from "@/lib/api/types";
import { getStoredQuote, storeQuote } from "@/lib/visits/quoteStore";
import { whatsAppLink } from "@/lib/visits/whatsapp";

// Leaflet necesita el navegador: el mapa se carga ya montado, como en Ajustes.
const PointMap = dynamic(() => import("@/components/settings/StartPointMap").then((m) => m.StartPointMap), { ssr: false });

export type VisitLocation = { address: string; city: string; references: string; latitude: number; longitude: number; quote: VisitQuoteDto };

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const GEO_FAILED = "No pudimos obtener tu ubicación. Mueve el mapa hasta tu puerta.";
const GEO_DENIED = "Tu navegador no nos dejó usar tu ubicación. Actívala en los permisos del sitio o mueve el mapa hasta tu puerta.";
const GEO_UNAVAILABLE = "No pudimos detectar dónde estás. Revisa que la ubicación del teléfono esté encendida o mueve el mapa hasta tu puerta.";
const GEO_TIMEOUT = "Tardamos demasiado en obtener tu ubicación. Intenta de nuevo o mueve el mapa hasta tu puerta.";
const GEO_INSECURE = "Tu navegador solo permite usar la ubicación en una conexión segura (https). Mueve el mapa hasta tu puerta.";

type Point = { latitude: number; longitude: number };

/**
 * Dirección y ubicación de la visita (009, diseño reparar-2-ubicacion y reparar-2-fuera-de-zona).
 * Mover el mapa no consulta nada (TAR-08): el cálculo se hace al pulsar «Continuar», una vez por punto, y se guarda en la pestaña.
 * Dentro de la cobertura sigue al calendario. Más lejos ofrece WhatsApp aquí mismo. Si no se pudo medir o se alcanzó el límite
 * (TAR-06, TAR-09) también sigue: la pantalla siguiente lo explica y el técnico coordina con el cliente.
 */
export function LocationStep({ onContinue, initial, purpose, embedded = false, beforeContinue, afterCity }: {
  /** 028.8: campos propios de la pantalla que lo contiene (el tipo de inmueble del borrador), justo debajo de Ciudad. */
  afterCity?: ReactNode;
  onContinue: (location: VisitLocation) => void;
  /** Lo que ya se llenó, al volver a este paso. */
  initial?: VisitLocation | null;
  /** «Equipment»: la compra de equipos no cobra distancia (EQU-06). Sin él, una reparación. */
  purpose?: "Equipment";
  /** 028.5: dentro de otra pantalla (completar un borrador). Sin título de página, y fuera de zona avisa sin esconder lo escrito. */
  embedded?: boolean;
  /** 028.5: revisa lo que la pantalla trae por fuera (los datos del cliente). Si devuelve false no se continúa; aquí se siguen señalando los campos propios. */
  beforeContinue?: () => boolean;
}) {
  const [address, setAddress] = useState(initial?.address ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [references, setReferences] = useState(initial?.references ?? "");
  const [point, setPoint] = useState<Point | null>(initial ? { latitude: initial.latitude, longitude: initial.longitude } : null);
  const [calculating, setCalculating] = useState(false);
  const [outOfZoneQuote, setOutOfZoneQuote] = useState<VisitQuoteDto | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ address?: string; city?: string; point?: string }>({});
  const [geoError, setGeoError] = useState<string | null>(null);

  const movePoint = (latitude: number, longitude: number) => {
    setPoint({ latitude, longitude });
    setErrors((current) => ({ ...current, point: undefined }));
    setGeoError(null);
    setQuoteError(null);
    if (embedded) setOutOfZoneQuote(null);
  };

  const useMyLocation = () => {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) return setGeoError(window.isSecureContext === false ? GEO_INSECURE : GEO_FAILED);
    navigator.geolocation.getCurrentPosition(
      (position) => movePoint(position.coords.latitude, position.coords.longitude),
      (error) => setGeoError(error?.code === 1 ? GEO_DENIED : error?.code === 2 ? GEO_UNAVAILABLE : error?.code === 3 ? GEO_TIMEOUT : GEO_FAILED),
      { timeout: 15000, maximumAge: 60000 },
    );
  };

  // Dentro de otra pantalla el formulario nunca se esconde: el aviso va debajo y se cambia la dirección arriba.
  const outOfZone = outOfZoneQuote !== null && !embedded;

  const next = async () => {
    const outsideOk = beforeContinue ? beforeContinue() : true;
    const found = {
      address: address.trim() ? undefined : "Escribe la dirección de la visita.",
      city: city.trim() ? undefined : "Escribe tu ciudad.",
      point: point ? undefined : "Marca en el mapa el punto de la visita.",
    };
    setErrors(found);
    if (!outsideOk || found.address || found.city || found.point || !point || calculating) return;
    setQuoteError(null);

    // El mismo punto no se calcula dos veces: el resultado guardado de la pestaña se reutiliza.
    // Un fallo del servicio de rutas no se recuerda: no gasta cupo en el servidor, así que volver a intentar es seguro y no queda atascado.
    // El límite alcanzado sí se recuerda: volver a preguntar no cambiaría nada.
    let quote = getStoredQuote(point.latitude, point.longitude, purpose);
    if (quote?.status === "Unavailable" && quote.reason !== "LimitReached") quote = null;
    if (!quote) {
      setCalculating(true);
      try {
        quote = await quoteVisit(point.latitude, point.longitude, purpose);
        storeQuote(point.latitude, point.longitude, quote, purpose);
      } catch (e) {
        setQuoteError(e instanceof ApiError ? e.message : GENERIC);
        return;
      } finally {
        setCalculating(false);
      }
    }
    if (quote.status === "OutOfZone") return setOutOfZoneQuote(quote);
    onContinue({ address: address.trim(), city: city.trim(), references: references.trim(), latitude: point.latitude, longitude: point.longitude, quote });
  };

  return (
    <div className="flex flex-col gap-5">
      {embedded ? (
        <h2 className="font-titulo text-2xl font-bold text-azul-oscuro">¿Dónde es la visita?</h2>
      ) : (
        <div>
          <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">¿Dónde es la visita?</h1>
          <p className="mt-2 text-gris">{outOfZone ? "Mueve el mapa hasta que el marcador quede en tu puerta." : "Con esto llegamos sin perdernos."}</p>
        </div>
      )}

      {/* Oculto, no quitado: lo escrito se conserva al cambiar la ubicación. */}
      <div hidden={outOfZone} className="flex flex-col gap-5">
        <Field testId="ubicacion-direccion" label="Dirección" placeholder="Calle, número, edificio y apartamento" autoComplete="street-address" value={address} error={errors.address} onChange={(e) => { setAddress(e.target.value); setErrors((c) => ({ ...c, address: undefined })); }} />
        <Field testId="ubicacion-ciudad" label="Ciudad" placeholder="Escribe tu ciudad" autoComplete="address-level2" value={city} error={errors.city} onChange={(e) => { setCity(e.target.value); setErrors((c) => ({ ...c, city: undefined })); }} />
        {afterCity}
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

      {outOfZoneQuote && point && !embedded ? (
        <OutOfZone quote={outOfZoneQuote} point={point} onChange={() => setOutOfZoneQuote(null)} />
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

          {quoteError ? (
            <p data-testid="ubicacion-estado-error" role="alert" className="font-semibold text-rojo">
              {quoteError}
            </p>
          ) : null}

          {embedded && outOfZoneQuote && point ? <OutOfZone quote={outOfZoneQuote} point={point} embedded /> : null}

          <Button testId="ubicacion-continuar" loading={calculating} disabled={embedded && outOfZoneQuote !== null} onClick={() => void next()}>
            {calculating ? "Calculando…" : "Continuar"}
          </Button>
          {embedded && outOfZoneQuote ? <p data-testid="ubicacion-cambia-direccion" className="-mt-3 text-center text-gris">Cambia la dirección para continuar.</p> : null}
        </>
      )}
    </div>
  );
}

function OutOfZone({ quote, point, onChange, embedded = false }: { quote: VisitQuoteDto; point: Point; onChange?: () => void; embedded?: boolean }) {
  const link = whatsAppLink(quote.whatsApp, point.latitude, point.longitude);
  return (
    <section data-testid="ubicacion-fuera-de-zona" className={`flex flex-col gap-4 rounded-xl border p-5 ${embedded ? "border-ocre bg-[#FFF6E5]" : "border-borde bg-white"}`}>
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
      {embedded || !onChange ? (
        <p data-testid="ubicacion-no-se-crea" className="text-center text-azul-oscuro">Puedes cambiar la dirección arriba. No creamos la orden.</p>
      ) : (
        <LinkButton testId="ubicacion-cambiar" className="self-center" onClick={onChange}>
          Cambiar la ubicación
        </LinkButton>
      )}
    </section>
  );
}
