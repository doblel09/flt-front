import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

type Handler = () => void;
const fake = vi.hoisted(() => {
  const handlers: Record<string, (e?: unknown) => void> = {};
  const state = { center: { lat: 18.4861, lng: -69.8312 } };
  const map = {
    on: (name: string, fn: (e?: unknown) => void) => { handlers[name] = fn; return map; },
    getCenter: () => state.center,
    getZoom: () => 12,
    setView: (c: { lat: number; lng: number }) => { state.center = c; },
    remove: () => undefined,
    // 1 grado = 1000 px: basta para medir distancias en pantalla.
    project: (c: { lat: number; lng: number }) => ({ distanceTo: (o: { x: number; y: number }) => Math.hypot(c.lat * 1000 - o.x, c.lng * 1000 - o.y), x: c.lat * 1000, y: c.lng * 1000 }),
  };
  return { handlers, state, map };
});
vi.mock("leaflet/dist/leaflet.css", () => ({}));
vi.mock("leaflet", () => ({ default: undefined, map: () => fake.map, tileLayer: () => ({ addTo: () => undefined }) }));

import { StartPointMap } from "./StartPointMap";

describe("StartPointMap — solo lo que hace la persona marca el punto", () => {
  it("a moveend fired by a resize (the center did not move) does not mark the point; a real move does", async () => {
    const onChange = vi.fn();
    render(<StartPointMap latitude={null} longitude={null} onChange={onChange} />);
    await waitFor(() => expect(fake.handlers.moveend).toBeDefined());

    (fake.handlers.moveend as Handler)(); // girar el celular: Leaflet avisa «moveend» con el mismo centro
    expect(onChange).not.toHaveBeenCalled();

    fake.state.center = { lat: 18.49, lng: -69.83 }; // la persona movió el mapa
    (fake.handlers.moveend as Handler)();
    expect(onChange).toHaveBeenCalledWith(18.49, -69.83);
  });
});
