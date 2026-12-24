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
export function StartPointMap({ latitude, longitude, onChange, testIdPrefix = "tarifas-mapa", ariaLabel = SETTINGS_ARIA, caption = settingsCaption, heightClass = "h-[210px]" }: StartPointMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const onChangeRef = useRef(onChange);
  const initial = useRef({ latitude, longitude });
  const programmatic = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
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

      // Solo lo que hace la persona marca el punto: mover el mapa desde el código no cuenta.
      created.on("moveend", () => {
        if (programmatic.current) return;
        const center = created.getCenter();
        onChangeRef.current(round(center.lat), round(center.lng));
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
    current.setView([latitude, longitude], current.getZoom(), { animate: false });
    programmatic.current = false;
  }, [latitude, longitude]);

  return (
    <div>
      <div className={`relative ${heightClass} overflow-hidden rounded-lg border border-borde`}>
        <div
          ref={container}
          data-testid={testIdPrefix}
          // Solo para las pruebas E2E: dónde quedó el punto, sin mostrarlo (la pantalla de ubicación no lleva textos bajo el mapa).
          data-point={latitude !== null && longitude !== null ? `${latitude.toFixed(6)},${longitude.toFixed(6)}` : ""}
          role="application"
          aria-label={ariaLabel}
          className="size-full"
        />
        <div
          data-testid={`${testIdPrefix}-pin`}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 z-[1000] size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-azul shadow-md"
        />
      </div>
      {caption ? (
        <p data-testid={`${testIdPrefix}-coordenadas`} className="mt-2 text-sm tabular-nums text-gris">
          {caption(latitude, longitude)}
        </p>
      ) : null}
    </div>
  );
}
