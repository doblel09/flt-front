import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OrderDetailDto } from "@/lib/api/types";
import { OrderDetail } from "./OrderDetail";

const api = vi.hoisted(() => ({ getOrder: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const detail = (change: Partial<OrderDetailDto> = {}): OrderDetailDto => ({
  id: "o1", number: "0001", status: "Pending", service: "Evaluación de intercomunicador", brand: "Kocom", model: "KS-100",
  symptoms: ["NoRing"], description: null, propertyType: "Building",
  customer: { name: "Ana Pérez", phone: "8095550100", email: null },
  address: "Calle Duarte 12", city: "Santo Domingo Este", reference: null, latitude: 18.48, longitude: -69.83,
  distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, paymentMethod: "Cash", appointment: null,
  photoUrls: [], notes: [], payments: [], createdAt: "2026-12-22T20:10:00Z", dataErasedAt: null, ...change,
});

beforeEach(() => api.getOrder.mockReset());

describe("OrderDetail — apartamentos del edificio (CAP-07)", () => {
  it("shows the row «Apartamentos del edificio» when the order has the count", async () => {
    api.getOrder.mockResolvedValue(detail({ apartmentCount: 24 }));
    render(<OrderDetail id="o1" />);

    const row = await screen.findByTestId("detalle-apartamentos");
    expect(row).toHaveTextContent("Apartamentos del edificio");
    expect(row).toHaveTextContent("24");
    expect(screen.getByTestId("detalle-inmueble")).toHaveTextContent("Edificio");
  });

  it("hides the row when the building has no count, or the order is not a building", async () => {
    api.getOrder.mockResolvedValue(detail({ apartmentCount: null }));
    const { unmount } = render(<OrderDetail id="o1" />);
    await screen.findByTestId("detalle-inmueble");
    expect(screen.queryByTestId("detalle-apartamentos")).not.toBeInTheDocument();
    unmount();

    api.getOrder.mockResolvedValue(detail({ propertyType: "House" }));
    render(<OrderDetail id="o1" />);
    await screen.findByTestId("detalle-inmueble");
    expect(screen.queryByTestId("detalle-apartamentos")).not.toBeInTheDocument();
  });
});
