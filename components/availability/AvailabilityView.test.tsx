import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { AvailabilityDto, Role } from "@/lib/api/types";
import { SessionContext } from "@/lib/auth/SessionProvider";
import { AvailabilityView } from "./AvailabilityView";

const api = vi.hoisted(() => ({
  getAvailability: vi.fn(),
  setAvailabilityDay: vi.fn(),
  applyAvailabilityRange: vi.fn(),
  getPickupPoints: vi.fn(),
  getPickupAvailability: vi.fn(),
  setPickupAvailabilityDay: vi.fn(),
  applyPickupAvailabilityRange: vi.fn(),
}));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

// 14 días: martes 22 de diciembre de 2026 a lunes 4 de enero de 2027.
const DATES = ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"];
const FULL = [{ start: "08:00", end: "17:00" }];

function calendar(overrides: Record<string, { start: string; end: string }[]> = {}): AvailabilityDto {
  return {
    from: DATES[0],
    to: DATES[13],
    keptAppointments: [],
    days: DATES.map((date) => ({ date, blocks: overrides[date] ?? (["2026-12-25", "2026-12-27", "2027-01-03"].includes(date) ? [] : FULL) })),
  };
}

const POINT_A = { id: "p1", name: "Punto A", address: "Calle 1", hourlyCapacity: 2, isActive: true };
const POINT_B = { id: "p2", name: "Punto B", address: "Calle 2", hourlyCapacity: 1, isActive: false };

function renderAs(role: Role, initialPointId: string | null = null) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <AvailabilityView initialPointId={initialPointId} />
    </SessionContext.Provider>,
  );
}

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  api.getAvailability.mockResolvedValue(calendar());
});
afterEach(() => vi.restoreAllMocks());

const ready = () => screen.findByTestId("disponibilidad-calendario");
const day = (date: string) => screen.getByTestId(`disponibilidad-dia-${date}`);

describe("AvailabilityView — the calendar", () => {
  it("shows the 14 days, each with its hours or «Cerrado», and the dates it covers", async () => {
    renderAs("Technician");
    await ready();

    expect(screen.getByTestId("disponibilidad-rango")).toHaveTextContent("Del 22 de diciembre al 4 de enero");
    expect(screen.getAllByTestId(/^disponibilidad-dia-/)).toHaveLength(14);
    expect(day("2026-12-22")).toHaveTextContent("Mar 22");
    expect(day("2026-12-22")).toHaveTextContent("8:00 a 5:00");
    expect(day("2026-12-25")).toHaveTextContent("Cerrado");
    expect(api.getAvailability).toHaveBeenCalledWith("intercom");
  });

  it("the technician has no area selector; the administrator can switch to Electrónicos", async () => {
    renderAs("Technician");
    await ready();
    expect(screen.queryByTestId("disponibilidad-area-electronics")).not.toBeInTheDocument();
  });

  it("the administrator switches to Electrónicos and sees the calendar of the first point (DIS-03)", async () => {
    api.getPickupPoints.mockResolvedValue([POINT_A, POINT_B]);
    api.getPickupAvailability.mockResolvedValue(calendar({ "2026-12-22": [{ start: "10:00", end: "14:00" }] }));
    renderAs("Administrator");
    await ready();
    expect(screen.getByTestId("disponibilidad-area-intercom")).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByTestId("disponibilidad-area-electronics"));

    expect(await screen.findByText("10:00 a 2:00")).toBeInTheDocument();
    expect(api.getPickupAvailability).toHaveBeenLastCalledWith("p1");
    expect(screen.getByTestId("disponibilidad-punto-p1")).toHaveAttribute("aria-pressed", "true");
    expect(api.getAvailability).not.toHaveBeenCalledWith("electronics");
  });

  it("the salesperson only sees Electrónicos, by point, and switching point loads that point", async () => {
    api.getPickupPoints.mockResolvedValue([POINT_A, POINT_B]);
    api.getPickupAvailability.mockImplementation(async (id: string) => (id === "p1" ? calendar() : calendar({ "2026-12-22": [{ start: "15:00", end: "17:00" }] })));
    renderAs("Salesperson");
    await ready();
    expect(screen.queryByTestId("disponibilidad-area-intercom")).not.toBeInTheDocument();
    expect(api.getAvailability).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId("disponibilidad-punto-p2"));

    expect(await screen.findByText("3:00 a 5:00")).toBeInTheDocument();
    expect(api.getPickupAvailability).toHaveBeenLastCalledWith("p2");
  });

  it("the administrator who comes from «Publicar horas» lands on Electrónicos with that point chosen", async () => {
    api.getPickupPoints.mockResolvedValue([POINT_A, POINT_B]);
    api.getPickupAvailability.mockResolvedValue(calendar());
    renderAs("Administrator", "p2");
    await ready();

    expect(api.getAvailability).not.toHaveBeenCalled();
    expect(screen.getByTestId("disponibilidad-area-electronics")).toHaveAttribute("aria-pressed", "true");
    expect(api.getPickupAvailability).toHaveBeenCalledWith("p2");
  });

  it("pressing the point that is already chosen keeps the calendar instead of loading forever", async () => {
    api.getPickupPoints.mockResolvedValue([POINT_A, POINT_B]);
    api.getPickupAvailability.mockResolvedValue(calendar());
    renderAs("Salesperson");
    await ready();

    await userEvent.click(screen.getByTestId("disponibilidad-punto-p1"));

    expect(screen.getByTestId("disponibilidad-calendario")).toBeInTheDocument();
    expect(api.getPickupAvailability).toHaveBeenCalledTimes(1);
  });

  it("opens the point asked for in the address", async () => {
    api.getPickupPoints.mockResolvedValue([POINT_A, POINT_B]);
    api.getPickupAvailability.mockResolvedValue(calendar());
    renderAs("Salesperson", "p2");
    await ready();

    expect(api.getPickupAvailability).toHaveBeenCalledWith("p2");
    expect(screen.getByTestId("disponibilidad-punto-p2")).toHaveAttribute("aria-pressed", "true");
  });

  it("saving a day of a point goes to that point, not to the area", async () => {
    api.getPickupPoints.mockResolvedValue([POINT_A]);
    api.getPickupAvailability.mockResolvedValue(calendar());
    api.setPickupAvailabilityDay.mockResolvedValue(calendar());
    renderAs("Salesperson");
    await ready();

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    expect(api.setPickupAvailabilityDay).toHaveBeenCalledWith("p1", "2026-12-22", FULL);
    expect(api.setAvailabilityDay).not.toHaveBeenCalled();
  });

  it("without points it says so instead of showing a calendar", async () => {
    api.getPickupPoints.mockResolvedValue([]);
    renderAs("Salesperson");

    expect(await screen.findByTestId("disponibilidad-sin-puntos")).toHaveTextContent("Aún no hay puntos de recogida");
    expect(screen.queryByTestId("disponibilidad-calendario")).not.toBeInTheDocument();
  });

  it("shows an error with «Reintentar» when the points cannot be loaded", async () => {
    api.getPickupPoints.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio."));
    api.getPickupPoints.mockResolvedValueOnce([POINT_A]);
    api.getPickupAvailability.mockResolvedValue(calendar());
    renderAs("Salesperson");

    expect(await screen.findByTestId("disponibilidad-puntos-error")).toHaveTextContent("No hay conexión");
    await userEvent.click(screen.getByTestId("disponibilidad-puntos-reintentar"));

    expect(await ready()).toBeInTheDocument();
  });

  it("shows «cargando», then an error with «Reintentar» when the API fails", async () => {
    api.getAvailability.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo."));
    renderAs("Technician");

    expect(screen.getByTestId("disponibilidad-cargando")).toBeInTheDocument();
    expect(await screen.findByTestId("disponibilidad-error")).toHaveTextContent("No hay conexión");

    await userEvent.click(screen.getByTestId("disponibilidad-reintentar"));
    expect(await ready()).toBeInTheDocument();
  });
});

describe("AvailabilityView — one day (DIS-01)", () => {
  it("choosing a day loads its hours into the editor and saves them as typed", async () => {
    api.setAvailabilityDay.mockResolvedValue(calendar({ "2026-12-22": [{ start: "09:00", end: "11:00" }] }));
    renderAs("Technician");
    await ready();

    await userEvent.click(day("2026-12-22"));
    expect(screen.getByTestId("disponibilidad-desde-0")).toHaveValue("08:00");
    expect(screen.getByTestId("disponibilidad-hasta-0")).toHaveValue("17:00");
    await userEvent.clear(screen.getByTestId("disponibilidad-desde-0"));
    await userEvent.type(screen.getByTestId("disponibilidad-desde-0"), "09:00");
    await userEvent.clear(screen.getByTestId("disponibilidad-hasta-0"));
    await userEvent.type(screen.getByTestId("disponibilidad-hasta-0"), "11:00");
    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    expect(api.setAvailabilityDay).toHaveBeenCalledWith("intercom", "2026-12-22", [{ start: "09:00", end: "11:00" }]);
    expect(await screen.findByText("9:00 a 11:00")).toBeInTheDocument();
    expect(screen.getByTestId("disponibilidad-aviso")).toHaveTextContent("Horas guardadas");
  });

  it("«Agregar horas» adds a block, «Quitar» removes it and «Marcar como cerrado» empties the day", async () => {
    api.setAvailabilityDay.mockResolvedValue(calendar());
    renderAs("Technician");
    await ready();
    await userEvent.click(day("2026-12-22"));

    await userEvent.click(screen.getByTestId("disponibilidad-agregar"));
    expect(screen.getByTestId("disponibilidad-bloque-1")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("disponibilidad-quitar-1"));
    expect(screen.queryByTestId("disponibilidad-bloque-1")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("disponibilidad-cerrado"));
    expect(screen.queryByTestId("disponibilidad-bloque-0")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));
    expect(api.setAvailabilityDay).toHaveBeenCalledWith("intercom", "2026-12-22", []);
  });

  it("blocks that overlap, or end before they start, are explained and nothing is sent", async () => {
    renderAs("Technician");
    await ready();
    await userEvent.click(day("2026-12-22"));
    await userEvent.click(screen.getByTestId("disponibilidad-agregar"));
    await userEvent.clear(screen.getByTestId("disponibilidad-desde-1"));
    await userEvent.type(screen.getByTestId("disponibilidad-desde-1"), "16:00");
    await userEvent.clear(screen.getByTestId("disponibilidad-hasta-1"));
    await userEvent.type(screen.getByTestId("disponibilidad-hasta-1"), "18:00");

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));
    expect(screen.getByTestId("disponibilidad-error")).toHaveTextContent("se cruzan");

    await userEvent.clear(screen.getByTestId("disponibilidad-hasta-1"));
    await userEvent.type(screen.getByTestId("disponibilidad-hasta-1"), "15:00");
    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));
    expect(screen.getByTestId("disponibilidad-error")).toHaveTextContent("hora final");
    expect(api.setAvailabilityDay).not.toHaveBeenCalled();
  });

  it("when the API refuses it shows its message and keeps what was typed", async () => {
    api.setAvailabilityDay.mockRejectedValue(new ApiError("FECHA_FUERA_DE_RANGO", "Solo se pueden publicar horas de hoy a los próximos 13 días."));
    renderAs("Technician");
    await ready();
    await userEvent.click(day("2026-12-22"));
    await userEvent.clear(screen.getByTestId("disponibilidad-desde-0"));
    await userEvent.type(screen.getByTestId("disponibilidad-desde-0"), "07:30");

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    expect(await screen.findByTestId("disponibilidad-error")).toHaveTextContent("próximos 13 días");
    expect(screen.getByTestId("disponibilidad-desde-0")).toHaveValue("07:30");
    expect(screen.getByTestId("disponibilidad-aplicar")).toBeEnabled();
  });
});

describe("AvailabilityView — appointments left outside the new hours (DIS-05)", () => {
  it("after saving a day it lists the appointments it kept", async () => {
    api.setAvailabilityDay.mockResolvedValue({
      ...calendar(),
      keptAppointments: [{ id: "a1", date: "2026-12-22", start: "14:00", end: "15:00", status: "Approved" }],
    });
    renderAs("Technician");
    await ready();
    await userEvent.click(day("2026-12-22"));

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    const kept = await screen.findByTestId("disponibilidad-conservadas");
    expect(kept).toHaveTextContent("Se conserva 1 cita fuera de las nuevas horas");
    expect(kept).toHaveTextContent("Mar 22, 2:00 p. m. a 3:00 p. m.");
    expect(kept).toHaveTextContent("Aprobada");
  });

  it("says nothing when no appointment was left outside", async () => {
    api.setAvailabilityDay.mockResolvedValue(calendar());
    renderAs("Technician");
    await ready();
    await userEvent.click(day("2026-12-22"));

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    await screen.findByTestId("disponibilidad-aviso");
    expect(screen.queryByTestId("disponibilidad-conservadas")).not.toBeInTheDocument();
  });

  it("a range lists them too, in plural", async () => {
    api.applyAvailabilityRange.mockResolvedValue({
      daysChanged: 7,
      availability: {
        ...calendar(),
        keptAppointments: [
          { id: "a1", date: "2026-12-28", start: "14:00", end: "15:00", status: "Pending" },
          { id: "a2", date: "2026-12-29", start: "16:00", end: "17:00", status: "Approved" },
        ],
      },
    });
    renderAs("Technician");
    await ready();
    await userEvent.click(screen.getByTestId("disponibilidad-modo-rango"));
    await userEvent.selectOptions(screen.getByTestId("disponibilidad-del"), "2026-12-28");
    await userEvent.selectOptions(screen.getByTestId("disponibilidad-al"), "2027-01-04");

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    expect(await screen.findByTestId("disponibilidad-conservadas")).toHaveTextContent("Se conservan 2 citas fuera de las nuevas horas");
  });
});

describe("AvailabilityView — a range of days (DIS-04)", () => {
  async function openRange(from = "2026-12-28", to = "2027-01-04") {
    await userEvent.click(screen.getByTestId("disponibilidad-modo-rango"));
    await userEvent.selectOptions(screen.getByTestId("disponibilidad-del"), from);
    await userEvent.selectOptions(screen.getByTestId("disponibilidad-al"), to);
  }

  it("counts how many days change: Monday 28 to Monday 4 without Sundays is 7", async () => {
    renderAs("Technician");
    await ready();

    await openRange();
    expect(screen.getByTestId("disponibilidad-semana-0")).toHaveAttribute("aria-pressed", "false"); // el domingo empieza apagado
    expect(screen.getByTestId("disponibilidad-aplicar")).toHaveTextContent("Aplicar a 7 días");
    expect(screen.getByTestId("disponibilidad-del")).toHaveValue("2026-12-28");
  });

  it("starts with Monday to Saturday chosen and the Sunday off", async () => {
    renderAs("Technician");
    await ready();
    await userEvent.click(screen.getByTestId("disponibilidad-modo-rango"));

    for (const weekday of [1, 2, 3, 4, 5, 6]) expect(screen.getByTestId(`disponibilidad-semana-${weekday}`)).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("disponibilidad-semana-0")).toHaveAttribute("aria-pressed", "false");
  });

  it("marks the days it will change in the calendar", async () => {
    renderAs("Technician");
    await ready();

    await openRange();

    expect(day("2026-12-28")).toHaveAttribute("aria-pressed", "true");
    expect(day("2027-01-03")).toHaveAttribute("aria-pressed", "false"); // domingo
    expect(day("2026-12-22")).toHaveAttribute("aria-pressed", "false");
  });

  it("applies the hours of the editor to the range and shows the new calendar", async () => {
    api.applyAvailabilityRange.mockResolvedValue({ daysChanged: 7, availability: calendar({ "2026-12-28": [{ start: "08:00", end: "12:00" }] }) });
    renderAs("Technician");
    await ready();
    await openRange();
    await userEvent.clear(screen.getByTestId("disponibilidad-hasta-0"));
    await userEvent.type(screen.getByTestId("disponibilidad-hasta-0"), "12:00");

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    expect(api.applyAvailabilityRange).toHaveBeenCalledWith("intercom", {
      from: "2026-12-28",
      to: "2027-01-04",
      weekdays: [1, 2, 3, 4, 5, 6],
      blocks: [{ start: "08:00", end: "12:00" }],
    });
    expect(await screen.findByTestId("disponibilidad-aviso")).toHaveTextContent("7 días");
    expect(day("2026-12-28")).toHaveTextContent("8:00 a 12:00");
  });

  it("when it would replace hours it asks to confirm, and «Reemplazar» sends it again confirmed", async () => {
    api.applyAvailabilityRange
      .mockRejectedValueOnce(new ApiError("CONFIRMACION_REQUERIDA", "Esto reemplaza las horas de 5 días. Confirma para continuar.", undefined, { daysChanged: 7, daysWithHours: 5 }))
      .mockResolvedValueOnce({ daysChanged: 7, availability: calendar() });
    renderAs("Technician");
    await ready();
    await openRange();

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));
    const confirmation = await screen.findByTestId("disponibilidad-confirmacion");
    expect(confirmation).toHaveTextContent("reemplaza las horas de 5 días");
    expect(api.applyAvailabilityRange).toHaveBeenCalledTimes(1);

    await userEvent.click(within(confirmation).getByTestId("disponibilidad-reemplazar"));

    expect(api.applyAvailabilityRange).toHaveBeenLastCalledWith("intercom", expect.objectContaining({ confirmReplace: true }));
    expect(screen.queryByTestId("disponibilidad-confirmacion")).not.toBeInTheDocument();
  });

  it("«Cancelar» in the confirmation changes nothing", async () => {
    api.applyAvailabilityRange.mockRejectedValue(new ApiError("CONFIRMACION_REQUERIDA", "Esto reemplaza las horas de 2 días.", undefined, { daysChanged: 7, daysWithHours: 2 }));
    renderAs("Technician");
    await ready();
    await openRange();
    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    await userEvent.click(await screen.findByTestId("disponibilidad-cancelar-reemplazo"));

    expect(screen.queryByTestId("disponibilidad-confirmacion")).not.toBeInTheDocument();
    expect(api.applyAvailabilityRange).toHaveBeenCalledTimes(1);
  });

  it("a range that runs backwards, or with no weekday, is explained and not sent", async () => {
    renderAs("Technician");
    await ready();
    await openRange("2027-01-04", "2026-12-28");

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));
    expect(screen.getByTestId("disponibilidad-error")).toHaveTextContent("final");

    await userEvent.selectOptions(screen.getByTestId("disponibilidad-del"), "2026-12-28");
    await userEvent.selectOptions(screen.getByTestId("disponibilidad-al"), "2027-01-04");
    for (const weekday of [1, 2, 3, 4, 5, 6]) await userEvent.click(screen.getByTestId(`disponibilidad-semana-${weekday}`));
    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));
    expect(screen.getByTestId("disponibilidad-error")).toHaveTextContent("día de la semana");
    expect(api.applyAvailabilityRange).not.toHaveBeenCalled();
  });

  it("closing a range sends an empty list of blocks", async () => {
    api.applyAvailabilityRange.mockResolvedValue({ daysChanged: 7, availability: calendar() });
    renderAs("Technician");
    await ready();
    await openRange();

    await userEvent.click(screen.getByTestId("disponibilidad-cerrado"));
    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    expect(api.applyAvailabilityRange).toHaveBeenCalledWith("intercom", expect.objectContaining({ blocks: [] }));
  });

  it("a 429 shows the wait and keeps the range and the hours", async () => {
    api.applyAvailabilityRange.mockRejectedValue(new ApiError("DEMASIADAS_SOLICITUDES", "Hiciste muchas solicitudes. Espera 30 segundos e intenta de nuevo.", 30));
    renderAs("Technician");
    await ready();
    await openRange();

    await userEvent.click(screen.getByTestId("disponibilidad-aplicar"));

    expect(await screen.findByTestId("disponibilidad-error")).toHaveTextContent("Espera 30 segundos");
    expect(screen.getByTestId("disponibilidad-del")).toHaveValue("2026-12-28");
    expect(screen.getByTestId("disponibilidad-desde-0")).toHaveValue("08:00");
  });
});
