import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderDetail } from "@/components/orders/OrderDetail";
import type { OrderDetailDto, Role } from "@/lib/api/types";
import { SessionContext } from "@/lib/auth/SessionProvider";

const api = vi.hoisted(() => ({ getOrder: vi.fn(), eraseCustomerData: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const detail = (change: Partial<OrderDetailDto> = {}): OrderDetailDto => ({
  id: "o1", number: "0001", status: "Closed", service: "Evaluación de intercomunicador", brand: "Kocom", model: null,
  symptoms: ["NoRing"], description: null, propertyType: "House",
  customer: { name: "Ana Pérez", phone: "8095550100", email: "ana@correo.com" },
  address: "Calle Duarte 12", city: "Santo Domingo Este", reference: null, latitude: 18.48, longitude: -69.83,
  distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, paymentMethod: "Cash",
  appointment: null, photoUrls: [], notes: [], payments: [], createdAt: "2026-12-22T20:10:00Z", dataErasedAt: null, ...change,
});

function show(role: Role) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <OrderDetail id="o1" />
    </SessionContext.Provider>,
  );
}

beforeEach(() => {
  api.getOrder.mockReset();
  api.eraseCustomerData.mockReset();
});

describe("OrderDetail, borrar datos del cliente", () => {
  it("the administrator sees the button", async () => {
    api.getOrder.mockResolvedValue(detail());
    show("Administrator");

    expect(await screen.findByTestId("borrado-abrir")).toHaveTextContent("Borrar datos del cliente");
  });

  it.each(["Technician", "Salesperson"] as const)("%s does not see the button", async (role) => {
    api.getOrder.mockResolvedValue(detail());
    show(role);

    await screen.findByTestId("detalle-numero");
    expect(screen.queryByTestId("borrado-abrir")).not.toBeInTheDocument();
  });

  it("an erased order shows the date and no button", async () => {
    api.getOrder.mockResolvedValue(detail({ dataErasedAt: "2026-12-23T19:05:00Z" }));
    show("Administrator");

    expect(await screen.findByTestId("borrado-fecha")).toHaveTextContent("Datos borrados el Miércoles 23, 3:05 p. m.");
    expect(screen.queryByTestId("borrado-abrir")).not.toBeInTheDocument();
  });

  it("after erasing, the order is reloaded", async () => {
    api.getOrder.mockResolvedValueOnce(detail()).mockResolvedValue(detail({ customer: { name: "Cliente eliminado", phone: "", email: "" }, dataErasedAt: "2026-12-23T19:05:00Z" }));
    api.eraseCustomerData.mockResolvedValue({ ordersErased: 1, erasedAt: "2026-12-23T19:05:00Z" });
    show("Administrator");
    await userEvent.click(await screen.findByTestId("borrado-abrir"));
    await userEvent.click(screen.getByTestId("borrado-identidad"));
    await userEvent.click(screen.getByTestId("borrado-confirmar"));

    expect(await screen.findByTestId("borrado-fecha")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("detalle-cliente-nombre")).toHaveTextContent("Cliente eliminado"));
    expect(api.getOrder).toHaveBeenCalledTimes(2);
  });
});
