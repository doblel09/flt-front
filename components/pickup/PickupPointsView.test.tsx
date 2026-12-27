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

// Leaflet necesita el navegador: el mapa se reemplaza por un doble que expone el punto y deja marcarlo.
vi.mock("@/components/settings/StartPointMap", () => ({
  StartPointMap: ({ latitude, longitude, onChange, testIdPrefix, caption }: { latitude: number | null; longitude: number | null; onChange: (a: number, b: number) => void; testIdPrefix?: string; caption?: ((a: number | null, b: number | null) => string) | null }) => (
    <div data-testid={testIdPrefix}>
      {latitude !== null && caption ? <p data-testid={`${testIdPrefix}-coordenadas`}>{caption(latitude, longitude)}</p> : null}
      <span data-testid="mapa-punto">{latitude === null ? "sin punto" : `${latitude},${longitude}`}</span>
      <button type="button" data-testid="mapa-marcar" onClick={() => onChange(18.5, -69.9)}>marcar</button>
    </div>
  ),
}));

const A: PickupPointDto = { id: "p1", name: "Punto Uno", address: "Calle Ficticia 1", hourlyCapacity: 3, isActive: true, latitude: 18.4861, longitude: -69.8312 };
const B: PickupPointDto = { id: "p2", name: "Punto Dos", address: "Calle Ficticia 2", hourlyCapacity: 1, isActive: false, latitude: null, longitude: null };

const DATES = ["2026-12-22", "2026-12-23"];
const calendar = (blocks: Record<string, { start: string; end: string }[]> = {}): AvailabilityDto => ({
  from: DATES[0],
  to: DATES[1],
  keptAppointments: [],
  days: DATES.map((date) => ({ date, blocks: blocks[date] ?? [] })),
});

function renderAs(role: Role) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true, latitude: 18.4861, longitude: -69.8312 };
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
    expect(screen.getByTestId("mapa-punto")).toHaveTextContent("sin punto");
    await userEvent.click(screen.getByTestId("mapa-marcar"));
    expect(screen.getByTestId("puntos-mapa-coordenadas")).toHaveTextContent("Ubicación: 18.500000, -69.900000");
    await userEvent.click(screen.getByTestId("puntos-guardar"));

    expect(api.createPickupPoint).toHaveBeenCalledWith({ name: "Punto Uno", address: "Calle Ficticia 1", hourlyCapacity: 3, latitude: 18.5, longitude: -69.9 });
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
    await userEvent.click(screen.getByTestId("mapa-marcar"));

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
    expect(screen.getByTestId("puntos-mapa-coordenadas")).toHaveTextContent("Ubicación: 18.486100, -69.831200");
    await userEvent.clear(screen.getByTestId("puntos-nombre"));
    await userEvent.type(screen.getByTestId("puntos-nombre"), "Nuevo nombre");
    await userEvent.click(screen.getByTestId("puntos-activo"));
    await userEvent.click(screen.getByTestId("puntos-guardar"));

    expect(api.updatePickupPoint).toHaveBeenCalledWith("p1", { name: "Nuevo nombre", address: "Calle Ficticia 1", hourlyCapacity: 3, isActive: false, latitude: 18.4861, longitude: -69.8312 });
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

describe("PickupPointsView — ubicación (TIE-08)", () => {
  it("marking the pin fills the location shown under the map", async () => {
    renderAs("Administrator");
    await userEvent.click(await screen.findByTestId("puntos-agregar"));

    expect(screen.getByText("Ubicación en el mapa")).toBeInTheDocument();
    expect(screen.getByText("Marca el punto en el mapa")).toBeInTheDocument();
    expect(screen.queryByTestId("puntos-mapa-coordenadas")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("mapa-marcar"));

    expect(screen.getByTestId("puntos-mapa-coordenadas")).toHaveTextContent("Ubicación: 18.500000, -69.900000");
  });

  it("without a location it does not save and says «Falta la ubicación…» as an alert; marking the pin clears it", async () => {
    renderAs("Administrator");
    await userEvent.click(await screen.findByTestId("puntos-agregar"));
    await userEvent.type(screen.getByTestId("puntos-nombre"), "Punto Uno");
    await userEvent.type(screen.getByTestId("puntos-direccion"), "Calle Ficticia 1");
    await userEvent.type(screen.getByTestId("puntos-cupo-campo"), "3");

    await userEvent.click(screen.getByTestId("puntos-guardar"));

    const error = screen.getByTestId("puntos-ubicacion-error");
    expect(error).toHaveTextContent("Falta la ubicación. Marca el punto en el mapa.");
    expect(error).toHaveAttribute("role", "alert");
    expect(api.createPickupPoint).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId("mapa-marcar"));
    expect(screen.queryByTestId("puntos-ubicacion-error")).not.toBeInTheDocument();
  });

  it("the server rejecting latitude or longitude shows the same location error", async () => {
    api.createPickupPoint.mockRejectedValue(new ApiError("PUNTO_INVALIDO", "Revisa el punto.", undefined, { fields: ["latitude", "longitude"] }));
    renderAs("Administrator");
    await userEvent.click(await screen.findByTestId("puntos-agregar"));
    await userEvent.type(screen.getByTestId("puntos-nombre"), "Punto");
    await userEvent.type(screen.getByTestId("puntos-direccion"), "Calle");
    await userEvent.type(screen.getByTestId("puntos-cupo-campo"), "2");
    await userEvent.click(screen.getByTestId("mapa-marcar"));
    await userEvent.click(screen.getByTestId("puntos-guardar"));

    expect(await screen.findByTestId("puntos-ubicacion-error")).toHaveTextContent("Falta la ubicación");
  });

  it("a point without a location shows «Falta la ubicación» in the list and «Editar y marcar ubicación»; the others do not", async () => {
    renderAs("Administrator");

    expect(await screen.findByTestId("puntos-sin-ubicacion-p2")).toHaveTextContent("Falta la ubicación");
    expect(screen.queryByTestId("puntos-sin-ubicacion-p1")).not.toBeInTheDocument();
    expect(screen.getByTestId("puntos-editar-p2")).toHaveTextContent("Editar y marcar ubicación");
    expect(screen.getByTestId("puntos-editar-p1")).toHaveTextContent("Editar punto");
  });

  it("an old point cannot be saved (not even to change its capacity or state) until its location is marked", async () => {
    api.updatePickupPoint.mockResolvedValue({ ...B, latitude: 18.5, longitude: -69.9 });
    renderAs("Administrator");
    await userEvent.click(await screen.findByTestId("puntos-editar-p2"));
    expect(screen.getByTestId("mapa-punto")).toHaveTextContent("sin punto");

    await userEvent.click(screen.getByTestId("puntos-guardar"));
    expect(screen.getByTestId("puntos-ubicacion-error")).toBeInTheDocument();
    expect(api.updatePickupPoint).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId("mapa-marcar"));
    await userEvent.click(screen.getByTestId("puntos-guardar"));

    expect(api.updatePickupPoint).toHaveBeenCalledWith("p2", { name: "Punto Dos", address: "Calle Ficticia 2", hourlyCapacity: 1, isActive: false, latitude: 18.5, longitude: -69.9 });
    await waitFor(() => expect(screen.queryByTestId("puntos-sin-ubicacion-p2")).not.toBeInTheDocument());
  });

  it("the salesperson sees no create or edit controls (only the administrator defines the location)", async () => {
    renderAs("Salesperson");

    expect(await screen.findByTestId("panel-sin-permiso")).toBeInTheDocument();
    expect(screen.queryByTestId("puntos-agregar")).not.toBeInTheDocument();
    expect(screen.queryByTestId("puntos-formulario")).not.toBeInTheDocument();
  });
});
