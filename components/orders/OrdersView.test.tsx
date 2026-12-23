import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { OrderListItemDto } from "@/lib/api/types";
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
