import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addToCart, cartSignature, readCart } from "@/lib/cart/cart";
import { EMPTY_DRAFT, EQUIPMENT_STORAGE_KEY, RepairDraftProvider } from "@/lib/repair/draft";
import type { RepairDraft } from "@/lib/repair/draft";
import { EquipmentAppointmentPage } from "./cita/AppointmentPage";
import { EquipmentLocationPage } from "./ubicacion/LocationPage";

const nav = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn(), search: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, back: nav.back }),
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const quote = { status: "Covered" as const, distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null };
const spot = { address: "Calle Duarte 12", city: "Santo Domingo Este", references: "", latitude: 18.48, longitude: -69.83, quote };

// Los pasos reales traen un mapa y llamadas a la API: aquí solo se comprueba cómo los usa cada página.
vi.mock("@/components/location/LocationStep", () => ({
  LocationStep: ({ onContinue }: { onContinue: (l: typeof spot) => void }) => (
    <button data-testid="falso-ubicacion" onClick={() => onContinue(spot)}>
      continuar
    </button>
  ),
}));
const held = { hold: { id: "h1", date: "2026-12-23", start: "11:00", end: "13:00", expiresAt: "2026-12-22T15:10:00Z" }, quote };
vi.mock("@/components/appointment/AppointmentStep", () => ({
  AppointmentStep: (props: { items?: unknown; kind?: string; locationHref?: string; latitude: number; onContinue: (c: typeof held) => void }) => (
    <div data-testid="falso-cita" data-items={JSON.stringify(props.items)} data-kind={props.kind} data-location={props.locationHref} data-lat={props.latitude}>
      <button data-testid="falso-cita-continuar" onClick={() => props.onContinue(held)}>
        continuar
      </button>
    </div>
  ),
}));

const wrap = (ui: React.ReactNode) => <RepairDraftProvider storageKey={EQUIPMENT_STORAGE_KEY}>{ui}</RepairDraftProvider>;
const saved = (): RepairDraft => JSON.parse(window.sessionStorage.getItem(EQUIPMENT_STORAGE_KEY) ?? "{}") as RepairDraft;

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  nav.push.mockReset();
  nav.search = "";
});

describe("compra de equipos — ubicación", () => {
  it("is step 2 of 4, saves the place in its own draft and opens the hours with the point", async () => {
    addToCart("a", 1);
    render(wrap(<EquipmentLocationPage />));

    expect(await screen.findByTestId("ubicacion-paso")).toHaveTextContent("Paso 2 de 4");
    await userEvent.click(await screen.findByTestId("falso-ubicacion"));

    expect(saved().location).toEqual(spot);
    expect(window.sessionStorage.getItem("flt-repair-draft")).toBeNull();
    expect(nav.push).toHaveBeenCalledWith("/comprar/cita?lat=18.48&lon=-69.83");
  });

  it("moving the point discards the hour chosen before", async () => {
    addToCart("a", 1);
    window.sessionStorage.setItem(EQUIPMENT_STORAGE_KEY, JSON.stringify({ ...EMPTY_DRAFT, location: { ...spot, latitude: 18.1 }, appointment: held }));
    render(wrap(<EquipmentLocationPage />));
    await userEvent.click(await screen.findByTestId("falso-ubicacion"));

    expect(saved().appointment).toBeNull();
  });

  it("with an empty cart it sends the customer to the catalog", async () => {
    render(wrap(<EquipmentLocationPage />));

    expect(await screen.findByTestId("ubicacion-carrito-vacio")).toBeInTheDocument();
    expect(screen.queryByTestId("falso-ubicacion")).not.toBeInTheDocument();
  });
});

describe("compra de equipos — cita", () => {
  it("is step 3 of 4 and asks for hours with the cart, charging only the distance", async () => {
    addToCart("a", 2);
    nav.search = "lat=18.48&lon=-69.83";
    render(wrap(<EquipmentAppointmentPage />));

    const step = await screen.findByTestId("falso-cita");
    expect(screen.getByTestId("cita-paso")).toHaveTextContent("Paso 3 de 4");
    expect(JSON.parse(step.getAttribute("data-items")!)).toEqual([{ productId: "a", quantity: 2 }]);
    expect(step).toHaveAttribute("data-kind", "equipment");
    expect(step).toHaveAttribute("data-location", "/comprar/ubicacion");
  });

  it("saves the hour with the signature of the cart and opens the review", async () => {
    addToCart("a", 2);
    nav.search = "lat=18.48&lon=-69.83";
    render(wrap(<EquipmentAppointmentPage />));
    await userEvent.click(await screen.findByTestId("falso-cita-continuar"));

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/comprar/confirmar"));
    expect(saved().appointment).toEqual(held);
    expect(saved().cartSignature).toBe(cartSignature(readCart()));
  });

  it("without a point it asks to mark the location first", async () => {
    addToCart("a", 1);
    render(wrap(<EquipmentAppointmentPage />));

    expect(await screen.findByTestId("cita-sin-ubicacion")).toBeInTheDocument();
  });

  it("with an empty cart it sends the customer to the catalog", async () => {
    nav.search = "lat=18.48&lon=-69.83";
    render(wrap(<EquipmentAppointmentPage />));

    expect(await screen.findByTestId("cita-carrito-vacio")).toBeInTheDocument();
    expect(screen.queryByTestId("falso-cita")).not.toBeInTheDocument();
  });
});
