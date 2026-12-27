"use client";

import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap } from "leaflet";
import { useEffect, useRef } from "react";

export type StartPointMapProps = {
  latitude: number | null;
  longitude: number | null;
  onChange: (latitude: number, longitude: number) => void;
  /** Por omisión el de Ajustes («tarifas-mapa»); el formulario del cliente usa otro. */
  testIdPrefix?: string;
  ariaLabel?: string;
  /** El texto de las coordenadas bajo el mapa; null lo oculta. Por omisión, el de Ajustes. */
  caption?: ((latitude: number | null, longitude: number | null) => string) | null;
  heightClass?: string;
  /** TIE-08: tocar el mapa también marca el punto (por omisión solo se mueve el mapa). */
  tapToMark?: boolean;
  /** TIE-08: mientras no hay punto, este aviso va sobre el mapa en lugar del pin. */
  emptyHint?: string;
  /** TIE-08: botones de zoom de 44 px y marco rojo cuando falta marcar el punto. */
  largeZoom?: boolean;
  invalid?: boolean;
  /** Id del elemento que describe el mapa (por ejemplo, el aviso de error). */
  describedBy?: string;
};

const SETTINGS_ARIA = "Mapa para marcar el punto de partida. Con el mapa enfocado, mueve el punto con las flechas del teclado.";
const settingsCaption = (latitude: number | null, longitude: number | null) =>
  latitude !== null && longitude !== null ? `Punto de partida: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}` : "Sin punto de partida";

// Santo Domingo Este: solo donde abre el mapa cuando aún no hay punto (no es el punto de partida de nadie).
const DEFAULT_CENTER: [number, number] = [18.4861, -69.8312];
const round = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * El mapa donde se marca desde dónde sale el técnico (TAR-01): el punto es el centro del mapa, bajo el pin.
 * Se mueve arrastrando, con los botones o con el teclado (las flechas, con el mapa enfocado).
 * Leaflet necesita el navegador, por eso se carga ya montado y no en el servidor.
 */
export function StartPointMap({ latitude, longitude, onChange, testIdPrefix = "tarifas-mapa", ariaLabel = SETTINGS_ARIA, caption = settingsCaption, heightClass = "h-[210px]", tapToMark = false, emptyHint, largeZoom = false, invalid = false, describedBy }: StartPointMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const onChangeRef = useRef(onChange);
  const initial = useRef({ latitude, longitude });
  const programmatic = useRef(false);
  const tapRef = useRef(tapToMark);
  // El último centro que ya se conoce: un «moveend» que no lo mueve (girar el celular, cambiar el tamaño, el zoom) no marca nada.
  const lastCenter = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
    tapRef.current = tapToMark;
  });

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      const start = initial.current;
      const hasPoint = start.latitude !== null && start.longitude !== null;
      const created = L.map(container.current, {
        center: hasPoint ? [start.latitude!, start.longitude!] : DEFAULT_CENTER,
        zoom: hasPoint ? 15 : 12,
        keyboard: true,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(created);

      lastCenter.current = created.getCenter();

      // Solo lo que hace la persona marca el punto: mover el mapa desde el código no cuenta.
      created.on("moveend", () => {
        if (programmatic.current) return;
        const center = created.getCenter();
        const last = lastCenter.current;
        if (last && created.project(center).distanceTo(created.project(last)) < 2) return;
        lastCenter.current = { lat: center.lat, lng: center.lng };
        onChangeRef.current(round(center.lat), round(center.lng));
      });
      // Tocar el mapa (si se pidió) lleva el punto hasta ahí: queda bajo el pin, igual que si se moviera el mapa.
      created.on("click", (e) => {
        if (!tapRef.current) return;
        lastCenter.current = { lat: e.latlng.lat, lng: e.latlng.lng };
        created.setView(e.latlng, created.getZoom(), { animate: false });
        onChangeRef.current(round(e.latlng.lat), round(e.latlng.lng));
      });
      map.current = created;
    });

    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Si el punto cambia desde fuera (por ejemplo, tras guardar), el mapa lo sigue.
  useEffect(() => {
    const current = map.current;
    if (!current || latitude === null || longitude === null) return;
    const center = current.getCenter();
    if (Math.abs(center.lat - latitude) < 1e-6 && Math.abs(center.lng - longitude) < 1e-6) return;
    programmatic.current = true;
    lastCenter.current = { lat: latitude, lng: longitude };
    current.setView([latitude, longitude], current.getZoom(), { animate: false });
    programmatic.current = false;
  }, [latitude, longitude]);

  const captionText = caption ? caption(latitude, longitude) : "";

  return (
    <div>
      <div className={`relative ${heightClass} overflow-hidden rounded-lg ${invalid ? "border-2 border-rojo" : "border border-borde"} ${largeZoom ? "flt-zoom-44" : ""}`}>
        <div
          ref={container}
          data-testid={testIdPrefix}
          // Solo para las pruebas E2E: dónde quedó el punto, sin mostrarlo (la pantalla de ubicación no lleva textos bajo el mapa).
          data-point={latitude !== null && longitude !== null ? `${latitude.toFixed(6)},${longitude.toFixed(6)}` : ""}
          role="application"
          aria-label={ariaLabel}
          aria-describedby={describedBy}
          className="size-full"
        />
        {emptyHint && latitude === null ? (
          <div
            data-testid={`${testIdPrefix}-sin-punto`}
            className="pointer-events-none absolute left-1/2 top-1/2 z-[1000] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white/95 px-3 py-2 text-center text-sm font-semibold text-azul-oscuro shadow"
          >
            {emptyHint}
          </div>
        ) : (
        <div
          data-testid={`${testIdPrefix}-pin`}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 z-[1000] size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-azul shadow-md"
        />
        )}
      </div>
      {captionText ? (
        <p data-testid={`${testIdPrefix}-coordenadas`} className="mt-2 text-sm tabular-nums text-gris">
          {captionText}
        </p>
      ) : null}
    </div>
  );
}
