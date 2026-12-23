import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { AgendaDto, Role } from "@/lib/api/types";
import { SessionContext } from "@/lib/auth/SessionProvider";
import { AgendaView } from "./AgendaView";

const api = vi.hoisted(() => ({ getAgenda: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

// Semana del lunes 21 al domingo 27 de diciembre de 2026.
const DATES = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"];

function week(overrides: Partial<Record<string, Partial<AgendaDto["days"][number]>>> = {}, from = DATES[0]): AgendaDto {
  return {
    from,
    to: DATES[6],
    days: DATES.map((date) => ({ date, closed: false, blocks: [{ start: "08:00", end: "17:00" }], appointments: [], ...overrides[date] })),
  };
}

const withAppointments = week({
  "2026-12-22": {
    appointments: [
      { id: "a1", start: "09:00", end: "10:00", status: "Approved", travelAndMarginMinutes: null },
      { id: "a2", start: "11:00", end: "12:00", status: "Pending", travelAndMarginMinutes: 50 },
    ],
  },
  "2026-12-25": { closed: true, blocks: [] },
  "2026-12-27": { closed: true, blocks: [] },
});

function renderAs(role: Role) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <AgendaView />
    </SessionContext.Provider>,
  );
}

beforeEach(() => {
  api.getAgenda.mockReset();
  api.getAgenda.mockResolvedValue(withAppointments);
});
afterEach(() => vi.restoreAllMocks());

const ready = () => screen.findByTestId("agenda-semana");

describe("AgendaView", () => {
  it("shows the week of the area with its dates, like the design", async () => {
    renderAs("Technician");
    await ready();

    expect(screen.getByRole("heading", { name: "Agenda" })).toBeInTheDocument();
    expect(screen.getByTestId("agenda-rango")).toHaveTextContent("Visitas de intercomunicación, del 21 al 27 de diciembre");
    expect(api.getAgenda).toHaveBeenCalledWith("intercom", undefined);
    for (const label of ["Lun 21", "Mar 22", "Mié 23", "Jue 24", "Vie 25", "Sáb 26", "Dom 27"]) expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("marks the days with no published hours as «Cerrado»", async () => {
    renderAs("Technician");
    await ready();

    expect(screen.getByTestId("agenda-cerrado-2026-12-25")).toHaveTextContent("Cerrado");
    expect(screen.getByTestId("agenda-cerrado-2026-12-27")).toHaveTextContent("Cerrado");
    expect(screen.queryByTestId("agenda-cerrado-2026-12-22")).not.toBeInTheDocument();
  });

  it("shows each appointment with its hour and whether it is confirmed or waiting for approval", async () => {
    renderAs("Technician");
    await ready();

    const approved = screen.getByTestId("agenda-cita-a1");
    expect(approved).toHaveTextContent("Evaluación");
    expect(approved).toHaveTextContent("9:00 a 10:00");
    expect(approved).toHaveTextContent("Confirmada");
    const pending = screen.getByTestId("agenda-cita-a2");
    expect(pending).toHaveTextContent("Pendiente de aprobar");
    expect(pending).toHaveAttribute("data-status", "Pending");
  });

  it("shows the travel and margin before the visit that has one", async () => {
    renderAs("Technician");
    await ready();

    expect(screen.getByTestId("agenda-viaje-a2")).toHaveTextContent("Viaje y margen 50 min");
    expect(screen.queryByTestId("agenda-viaje-a1")).not.toBeInTheDocument();
  });

  it("has a legend", async () => {
    renderAs("Technician");
    await ready();

    const legend = screen.getByTestId("agenda-leyenda");
    expect(within(legend).getByText("Confirmada")).toBeInTheDocument();
    expect(within(legend).getByText("Pendiente de aprobar")).toBeInTheDocument();
    expect(within(legend).getByText("Viaje entre visitas")).toBeInTheDocument();
  });

  it("«Semana siguiente» and «Semana anterior» move a week at a time", async () => {
    renderAs("Technician");
    await ready();

    await userEvent.click(screen.getByTestId("agenda-siguiente"));
    expect(api.getAgenda).toHaveBeenLastCalledWith("intercom", "2026-12-28");

    await userEvent.click(screen.getByTestId("agenda-anterior"));
    expect(api.getAgenda).toHaveBeenLastCalledWith("intercom", "2026-12-14");
  });

  it("the salesperson sees Electrónicos; the administrator can switch between areas", async () => {
    renderAs("Salesperson");
    await ready();
    expect(api.getAgenda).toHaveBeenCalledWith("electronics", undefined);
    expect(screen.queryByTestId("agenda-area-intercom")).not.toBeInTheDocument();
  });

  it("the administrator switches the area and loads that agenda", async () => {
    renderAs("Administrator");
    await ready();

    await userEvent.click(screen.getByTestId("agenda-area-electronics"));

    await vi.waitFor(() => expect(api.getAgenda).toHaveBeenLastCalledWith("electronics", undefined));
    expect(screen.getByTestId("agenda-area-electronics")).toHaveAttribute("aria-pressed", "true");
  });

  it("shows loading, then the error with «Reintentar»", async () => {
    api.getAgenda.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo."));
    renderAs("Technician");

    expect(screen.getByTestId("agenda-cargando")).toBeInTheDocument();
    expect(await screen.findByTestId("agenda-error")).toHaveTextContent("No hay conexión");
    await userEvent.click(screen.getByTestId("agenda-reintentar"));

    expect(await ready()).toBeInTheDocument();
  });
});
