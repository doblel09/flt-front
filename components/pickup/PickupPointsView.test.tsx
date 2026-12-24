import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { AvailabilityDto, PickupPointDto, Role } from "@/lib/api/types";
import { SessionContext } from "@/lib/auth/SessionProvider";
import { setViewport } from "@/test-utils/viewport";
import { PickupPointsView } from "./PickupPointsView";

const api = vi.hoisted(() => ({ getPickupPoints: vi.fn(), createPickupPoint: vi.fn(), updatePickupPoint: vi.fn(), getPickupAvailability: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const A: PickupPointDto = { id: "p1", name: "Punto Uno", address: "Calle Ficticia 1", hourlyCapacity: 3, isActive: true };
const B: PickupPointDto = { id: "p2", name: "Punto Dos", address: "Calle Ficticia 2", hourlyCapacity: 1, isActive: false };

const DATES = ["2026-12-22", "2026-12-23"];
const calendar = (blocks: Record<string, { start: string; end: string }[]> = {}): AvailabilityDto => ({
  from: DATES[0],
  to: DATES[1],
  keptAppointments: [],
  days: DATES.map((date) => ({ date, blocks: blocks[date] ?? [] })),
});

function renderAs(role: Role) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <PickupPointsView />
    </SessionContext.Provider>,
  );
}

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  api.getPickupPoints.mockResolvedValue([A, B]);
  api.getPickupAvailability.mockImplementation(async (id: string) => (id === "p1" ? calendar({ "2026-12-23": [{ start: "14:00", end: "18:00" }] }) : calendar()));
});
afterEach(() => vi.restoreAllMocks());

describe("PickupPointsView — table on wide screens (026.5, RSP-03)", () => {
  it("shows the same data and actions as table rows, and cards on a phone", async () => {
    setViewport(1280);
    const { unmount } = renderAs("Administrator");

    const table = await screen.findByRole("table", { name: "Puntos de recogida" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Punto", "Estado", "Próximas horas", "Cupo por hora", "Acciones"]);
    const row = within(screen.getByTestId("puntos-punto-p1"));
    expect(row.getByText("Punto Uno")).toBeInTheDocument();
    expect(row.getByText("Calle Ficticia 1")).toBeInTheDocument();
    expect(screen.getByTestId("puntos-estado-p2")).toHaveTextContent("Inactivo");
    await waitFor(() => expect(screen.getByTestId("puntos-horas-p1")).toHaveTextContent("Mié 23, 2:00 a 6:00"));
    expect(screen.getByTestId("puntos-cupo-p1")).toHaveTextContent("3 órdenes");
    expect(screen.getByTestId("puntos-editar-p1")).toHaveTextContent("Editar punto");
    expect(screen.getByTestId("puntos-publicar-p1")).toHaveAttribute("href", "/panel/disponibilidad?punto=p1");
    unmount();

    setViewport(360);
    renderAs("Administrator");
    expect(await screen.findByTestId("puntos-punto-p1")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("PickupPointsView — the list", () => {
  it("shows each point with its state, address, next hours and capacity, and the two actions", async () => {
    renderAs("Administrator");

    const card = await screen.findByTestId("puntos-punto-p1");
    expect(within(card).getByText("Punto Uno")).toBeInTheDocument();
    expect(screen.getByTestId("puntos-estado-p1")).toHaveTextContent("Activo");
    expect(screen.getByTestId("puntos-estado-p2")).toHaveTextContent("Inactivo");
    expect(within(card).getByText("Calle Ficticia 1")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("puntos-horas-p1")).toHaveTextContent("Mié 23, 2:00 a 6:00"));
    await waitFor(() => expect(screen.getByTestId("puntos-horas-p2")).toHaveTextContent("Sin horas publicadas"));
    expect(screen.getByTestId("puntos-cupo-p1")).toHaveTextContent("3 órdenes");
    expect(screen.getByTestId("puntos-cupo-p2")).toHaveTextContent("1 orden");
    expect(screen.getByTestId("puntos-editar-p1")).toHaveTextContent("Editar punto");
    expect(screen.getByTestId("puntos-publicar-p1")).toHaveAttribute("href", "/panel/disponibilidad?punto=p1");
  });

  it("says there are no points yet and offers to add the first", async () => {
    api.getPickupPoints.mockResolvedValue([]);
    renderAs("Administrator");

    expect(await screen.findByTestId("puntos-vacio")).toHaveTextContent("Aún no hay puntos de recogida");
    expect(screen.getByTestId("puntos-agregar")).toBeInTheDocument();
  });

  it("shows «cargando» and then an error with «Reintentar» when the API fails", async () => {
    api.getPickupPoints.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio."));
    renderAs("Administrator");

    expect(screen.getByTestId("puntos-cargando")).toBeInTheDocument();
    expect(await screen.findByTestId("puntos-error")).toHaveTextContent("No hay conexión");
    await userEvent.click(screen.getByTestId("puntos-reintentar"));
    expect(await screen.findByTestId("puntos-punto-p1")).toBeInTheDocument();
  });

  it("a point whose hours cannot be read still shows, with a notice", async () => {
    api.getPickupAvailability.mockRejectedValue(new ApiError("SIN_CONEXION", "x"));
    renderAs("Administrator");

    await waitFor(() => expect(screen.getByTestId("puntos-horas-p1")).toHaveTextContent("No se pudieron cargar"));
    expect(screen.getByTestId("puntos-punto-p1")).toBeInTheDocument();
  });

  it("only the administrator manages points", async () => {
    renderAs("Salesperson");

    expect(await screen.findByTestId("panel-sin-permiso")).toBeInTheDocument();
    expect(api.getPickupPoints).not.toHaveBeenCalled();
  });
});

describe("PickupPointsView — create and edit", () => {
  it("creates a point and shows it in the list", async () => {
    api.getPickupPoints.mockResolvedValue([]);
    api.createPickupPoint.mockResolvedValue(A);
    renderAs("Administrator");
    await userEvent.click(await screen.findByTestId("puntos-agregar"));

    await userEvent.type(screen.getByTestId("puntos-nombre"), "Punto Uno");
    await userEvent.type(screen.getByTestId("puntos-direccion"), "Calle Ficticia 1");
    await userEvent.type(screen.getByTestId("puntos-cupo-campo"), "3");
    await userEvent.click(screen.getByTestId("puntos-guardar"));

    expect(api.createPickupPoint).toHaveBeenCalledWith({ name: "Punto Uno", address: "Calle Ficticia 1", hourlyCapacity: 3 });
    expect(await screen.findByTestId("puntos-punto-p1")).toBeInTheDocument();
    expect(screen.queryByTestId("puntos-formulario")).not.toBeInTheDocument();
    expect(screen.getByTestId("puntos-aviso")).toHaveTextContent("Punto guardado.");
  });

  it("checks name, address and a capacity of at least 1 before sending", async () => {
    renderAs("Administrator");
    await userEvent.click(await screen.findByTestId("puntos-agregar"));

    await userEvent.type(screen.getByTestId("puntos-cupo-campo"), "0");
    await userEvent.click(screen.getByTestId("puntos-guardar"));

    expect(screen.getByTestId("puntos-nombre-error")).toBeInTheDocument();
    expect(screen.getByTestId("puntos-direccion-error")).toBeInTheDocument();
    expect(screen.getByTestId("puntos-cupo-campo-error")).toHaveTextContent("1 o más");
    expect(api.createPickupPoint).not.toHaveBeenCalled();
  });

  it("marks the fields the server rejected", async () => {
    api.createPickupPoint.mockRejectedValue(new ApiError("PUNTO_INVALIDO", "Revisa el punto.", undefined, { fields: ["address"] }));
    renderAs("Administrator");
    await userEvent.click(await screen.findByTestId("puntos-agregar"));
    await userEvent.type(screen.getByTestId("puntos-nombre"), "Punto");
    await userEvent.type(screen.getByTestId("puntos-direccion"), "Calle");
    await userEvent.type(screen.getByTestId("puntos-cupo-campo"), "2");

    await userEvent.click(screen.getByTestId("puntos-guardar"));

    expect(await screen.findByTestId("puntos-direccion-error")).toBeInTheDocument();
    expect(screen.getByTestId("puntos-formulario-error")).toHaveTextContent("Revisa el punto.");
    expect(screen.getByTestId("puntos-formulario")).toBeInTheDocument();
  });

  it("edits a point with its data, can deactivate it, and sends the new state", async () => {
    api.updatePickupPoint.mockResolvedValue({ ...A, name: "Nuevo nombre", isActive: false });
    renderAs("Administrator");
    await userEvent.click(await screen.findByTestId("puntos-editar-p1"));

    expect(screen.getByTestId("puntos-nombre")).toHaveValue("Punto Uno");
    expect(screen.getByTestId("puntos-direccion")).toHaveValue("Calle Ficticia 1");
    expect(screen.getByTestId("puntos-cupo-campo")).toHaveValue(3);
    await userEvent.clear(screen.getByTestId("puntos-nombre"));
    await userEvent.type(screen.getByTestId("puntos-nombre"), "Nuevo nombre");
    await userEvent.click(screen.getByTestId("puntos-activo"));
    await userEvent.click(screen.getByTestId("puntos-guardar"));

    expect(api.updatePickupPoint).toHaveBeenCalledWith("p1", { name: "Nuevo nombre", address: "Calle Ficticia 1", hourlyCapacity: 3, isActive: false });
    await waitFor(() => expect(screen.getByTestId("puntos-estado-p1")).toHaveTextContent("Inactivo"));
    expect(screen.getByTestId("puntos-punto-p1")).toHaveTextContent("Nuevo nombre");
  });

  it("cancel closes the form without saving", async () => {
    renderAs("Administrator");
    await userEvent.click(await screen.findByTestId("puntos-editar-p1"));

    await userEvent.click(screen.getByTestId("puntos-cancelar"));

    expect(screen.queryByTestId("puntos-formulario")).not.toBeInTheDocument();
    expect(api.updatePickupPoint).not.toHaveBeenCalled();
  });
});
