import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { OrderListItemDto } from "@/lib/api/types";
import { SessionContext } from "@/lib/auth/SessionProvider";
import type { SessionContextValue } from "@/lib/auth/SessionProvider";
import { setViewport } from "@/test-utils/viewport";
import { OrdersView } from "./OrdersView";

const api = vi.hoisted(() => ({ getOrders: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const row = (change: Partial<OrderListItemDto> = {}): OrderListItemDto => ({
  id: "o1", number: "0001", customer: "Ana Pérez", type: "Repair", status: "Pending", total: 1420,
  appointmentStart: "2026-12-23T15:00:00Z", appointmentStatus: "Pending", ...change,
});

beforeEach(() => {
  api.getOrders.mockReset();
});

describe("OrdersView", () => {
  it("lists the orders with customer, appointment, total and status", async () => {
    api.getOrders.mockResolvedValue([row(), row({ id: "o2", number: "0002", customer: "José Marte", status: "Confirmed", appointmentStart: null, total: null })]);
    render(<OrdersView />);

    expect(await screen.findByTestId("ordenes-fila-o1")).toHaveAttribute("href", "/panel/ordenes/o1");
    expect(screen.getByTestId("ordenes-fila-o1")).toHaveTextContent("0001 · Ana Pérez");
    expect(screen.getByTestId("ordenes-fila-o1")).toHaveTextContent("Miércoles 23, 11:00 a. m. · RD$1,420");
    expect(screen.getByTestId("ordenes-estado-o1")).toHaveTextContent("Pendiente");
    expect(screen.getByTestId("ordenes-fila-o2")).toHaveTextContent("Sin cita");
    expect(screen.getByTestId("ordenes-estado-o2")).toHaveTextContent("Confirmada");
    expect(api.getOrders).toHaveBeenCalledWith(undefined);
  });

  it("BOR-09: each order shows its channel as text, Chatbot or Web, in the card and in the table", async () => {
    api.getOrders.mockResolvedValue([row({ channel: "Chatbot" }), row({ id: "o2", number: "0002", channel: "Web" }), row({ id: "o3", number: "0003" })]);
    setViewport(360);
    const { unmount } = render(<OrdersView />);

    expect(await screen.findByTestId("ordenes-canal-o1")).toHaveTextContent("Chatbot");
    expect(screen.getByTestId("ordenes-canal-o2")).toHaveTextContent("Web");
    expect(screen.getByTestId("ordenes-canal-o3")).toHaveTextContent("Web");
    expect(screen.getByTestId("ordenes-fila-o1")).toHaveAccessibleName(/Chatbot/);
    unmount();

    setViewport(1024);
    render(<OrdersView />);
    expect(await screen.findByRole("columnheader", { name: "Canal" })).toBeInTheDocument();
    expect(within(screen.getByTestId("ordenes-fila-o1")).getByTestId("ordenes-canal-o1")).toHaveTextContent("Chatbot");
    expect(within(screen.getByTestId("ordenes-fila-o2")).getByTestId("ordenes-canal-o2")).toHaveTextContent("Web");
  });

  it("filters by status asking the server", async () => {
    api.getOrders.mockResolvedValue([row()]);
    render(<OrdersView />);
    await screen.findByTestId("ordenes-fila-o1");

    api.getOrders.mockResolvedValue([]);
    await userEvent.click(screen.getByTestId("ordenes-filtro-closed"));

    expect(api.getOrders).toHaveBeenLastCalledWith("Closed");
    expect(await screen.findByTestId("ordenes-vacio")).toHaveTextContent("No hay órdenes con ese estado.");
    expect(screen.getByTestId("ordenes-filtro-closed")).toHaveAttribute("aria-pressed", "true");
  });

  it("022: shows the new statuses and filters by them asking the server", async () => {
    api.getOrders.mockResolvedValue([row({ type: "Equipment", status: "EnRoute" }), row({ id: "o2", number: "0002", type: "Equipment", status: "Installed" })]);
    render(<OrdersView />);

    expect(await screen.findByTestId("ordenes-estado-o1")).toHaveTextContent("En camino");
    expect(screen.getByTestId("ordenes-estado-o2")).toHaveTextContent("Instalada");

    api.getOrders.mockResolvedValue([]);
    await userEvent.click(screen.getByTestId("ordenes-filtro-enroute"));
    expect(api.getOrders).toHaveBeenLastCalledWith("EnRoute");
    await screen.findByTestId("ordenes-vacio");
    await userEvent.click(screen.getByTestId("ordenes-filtro-installed"));
    expect(api.getOrders).toHaveBeenLastCalledWith("Installed");
    expect(screen.getByTestId("ordenes-filtro-installed")).toHaveTextContent("Instaladas");
  });

  it("says when there are no orders at all", async () => {
    api.getOrders.mockResolvedValue([]);
    render(<OrdersView />);
    expect(await screen.findByTestId("ordenes-vacio")).toHaveTextContent("No hay órdenes todavía.");
  });

  it("shows the loading state and then an error with retry", async () => {
    api.getOrders.mockRejectedValueOnce(new ApiError("ERROR", "No hay conexión con el servicio.")).mockResolvedValue([row()]);
    render(<OrdersView />);
    expect(screen.getByTestId("ordenes-cargando")).toBeInTheDocument();

    expect(await screen.findByTestId("ordenes-error")).toHaveTextContent("No hay conexión");
    await userEvent.click(screen.getByTestId("ordenes-reintentar"));

    expect(await screen.findByTestId("ordenes-fila-o1")).toBeInTheDocument();
  });

  it("021: shows the type of each order, repair or equipment purchase", async () => {
    api.getOrders.mockResolvedValue([row(), row({ id: "o3", number: "0003", type: "Equipment", total: 13420 })]);
    render(<OrdersView />);

    expect(await screen.findByTestId("ordenes-fila-o1")).toHaveTextContent("Reparación");
    expect(screen.getByTestId("ordenes-fila-o3")).toHaveTextContent("Compra de equipos");
    expect(screen.getByTestId("ordenes-fila-o3")).not.toHaveTextContent("Reparación");
    expect(screen.getByTestId("ordenes-tipo-o3")).toHaveTextContent("Compra de equipos");
  });
});

// 025: órdenes de tienda y el vendedor.
describe("OrdersView — electronics orders (025)", () => {
  const as = (role: string) =>
    ({ status: "authenticated", user: { id: "u", name: "X", email: "x@x.com", role } }) as unknown as SessionContextValue;
  const store = row({ id: "s1", number: "0007", customer: "Luis Gómez", type: "Store", appointmentStart: null, appointmentStatus: null, total: 64000, pickupStart: "2026-12-24T14:00:00Z", pickupPoint: "Punto Centro" });

  it("shows the type and the pickup (hour and point) of a store order, and never «Sin cita»", async () => {
    api.getOrders.mockResolvedValue([store]);
    render(<OrdersView />);

    expect(await screen.findByTestId("ordenes-tipo-s1")).toHaveTextContent("Compra de electrónicos");
    expect(screen.getByTestId("ordenes-recogida-s1")).toHaveTextContent("Recoge Jueves 24, 10:00 a. m., Punto Centro");
    expect(screen.getByTestId("ordenes-fila-s1")).toHaveTextContent("RD$64,000");
    expect(screen.getByTestId("ordenes-fila-s1")).not.toHaveTextContent("Sin cita");
  });

  it("the salesperson sees the store title and only the filters that apply to store orders", async () => {
    api.getOrders.mockResolvedValue([store]);
    render(
      <SessionContext.Provider value={as("Salesperson")}>
        <OrdersView />
      </SessionContext.Provider>,
    );

    expect(await screen.findByTestId("ordenes-fila-s1")).toBeInTheDocument();
    expect(screen.getByTestId("ordenes-subtitulo")).toHaveTextContent("Compras de electrónicos para recoger");
    for (const key of ["all", "pending", "closed", "cancelled"]) expect(screen.getByTestId(`ordenes-filtro-${key}`)).toBeInTheDocument();
    for (const key of ["confirmed", "enroute", "installed", "evaluated"]) expect(screen.queryByTestId(`ordenes-filtro-${key}`)).not.toBeInTheDocument();
  });

  it("the technician keeps all the filters and the repair subtitle", async () => {
    api.getOrders.mockResolvedValue([row()]);
    render(
      <SessionContext.Provider value={as("Technician")}>
        <OrdersView />
      </SessionContext.Provider>,
    );

    await screen.findByTestId("ordenes-fila-o1");
    expect(screen.getByTestId("ordenes-subtitulo")).toHaveTextContent("Reparaciones de intercomunicación");
    expect(screen.getByTestId("ordenes-filtro-enroute")).toBeInTheDocument();
  });
});

describe("OrdersView — delivered store orders (026)", () => {
  const as = (role: string) =>
    ({ status: "authenticated", user: { id: "u", name: "X", email: "x@x.com", role } }) as unknown as SessionContextValue;
  it("a closed store order is labeled Entregada and the salesperson filter is Entregadas", async () => {
    api.getOrders.mockResolvedValue([row({ id: "s9", type: "Store", status: "Closed", appointmentStart: null, pickupStart: "2026-12-24T14:00:00Z", pickupPoint: "Punto Centro" }), row({ id: "o9", status: "Closed" })]);
    render(
      <SessionContext.Provider value={as("Salesperson")}>
        <OrdersView />
      </SessionContext.Provider>,
    );

    expect(await screen.findByTestId("ordenes-estado-s9")).toHaveTextContent("Entregada");
    expect(screen.getByTestId("ordenes-estado-o9")).toHaveTextContent("Cerrada");
    expect(screen.getByTestId("ordenes-filtro-closed")).toHaveTextContent("Entregadas");
  });
});

// 026.5: de 768 px en adelante la lista es una tabla con los mismos datos.
describe("OrdersView — table on wide screens (026.5, RSP-03)", () => {
  it("shows the same orders as table rows, with the same data-testid, and no cards", async () => {
    setViewport(1280);
    api.getOrders.mockResolvedValue([row(), row({ id: "s1", number: "0007", customer: "Luis Gómez", type: "Store", appointmentStart: null, total: 64000, pickupStart: "2026-12-24T14:00:00Z", pickupPoint: "Punto Centro" })]);
    render(<OrdersView />);

    const table = await screen.findByRole("table", { name: "Órdenes" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Orden", "Cliente", "Tipo", "Canal", "Cita", "Total", "Estado"]);
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(screen.getByTestId("ordenes-fila-o1")).toHaveTextContent("0001");
    expect(screen.getByTestId("ordenes-fila-o1")).toHaveTextContent("Ana Pérez");
    expect(screen.getByTestId("ordenes-fila-o1")).toHaveTextContent("Miércoles 23, 11:00 a. m.");
    expect(screen.getByTestId("ordenes-fila-o1")).toHaveTextContent("RD$1,420");
    expect(screen.getByTestId("ordenes-estado-o1")).toHaveTextContent("Pendiente");
    expect(screen.getByTestId("ordenes-numero-o1")).toHaveTextContent("0001");
    expect(screen.getByTestId("ordenes-tipo-s1")).toHaveTextContent("Compra de electrónicos");
    expect(screen.getByTestId("ordenes-recogida-s1")).toHaveTextContent("Recoge Jueves 24, 10:00 a. m., Punto Centro");
    expect(within(screen.getByTestId("ordenes-fila-o1")).getByRole("link")).toHaveAttribute("href", "/panel/ordenes/o1");
    expect(screen.queryByRole("list", { name: "Órdenes" })).not.toBeInTheDocument();
  });

  it("on a phone the same orders are cards", async () => {
    setViewport(360);
    api.getOrders.mockResolvedValue([row()]);
    render(<OrdersView />);

    expect(await screen.findByTestId("ordenes-fila-o1")).toHaveAttribute("href", "/panel/ordenes/o1");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
