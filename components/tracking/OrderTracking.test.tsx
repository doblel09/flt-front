import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { TrackingDto } from "@/lib/api/types";
import { OrderTracking } from "./OrderTracking";

const api = vi.hoisted(() => ({ getTracking: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const order = (change: Partial<TrackingDto> = {}): TrackingDto => ({
  number: "0001", status: "Pending", service: "Evaluación de intercomunicador", brand: "Kocom", address: "Calle Duarte 12", city: "Santo Domingo Este",
  total: 1420, paymentMethod: "Cash", createdAt: "2026-12-22T20:10:00Z",
  appointment: { date: "2026-12-23", start: "11:00", end: "12:00", status: "Pending" }, ...change,
});

beforeEach(() => {
  api.getTracking.mockReset();
});

describe("OrderTracking", () => {
  it("SEG-01: shows the number, the pending appointment, the progress and the details", async () => {
    api.getTracking.mockResolvedValue(order());
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-numero")).toHaveTextContent("Orden 0001");
    expect(screen.getByTestId("orden-titulo")).toHaveTextContent("Tu cita está pendiente");
    expect(screen.getByTestId("orden-mensaje")).toHaveTextContent("Miércoles 23, 11:00 a. m. Te avisamos por correo cuando la aprobemos.");
    expect(screen.getByTestId("orden-paso-recibida")).toHaveTextContent("Martes 22, 4:10 p. m.");
    expect(screen.getByTestId("orden-paso-recibida")).toHaveAttribute("data-done", "true");
    expect(screen.getByTestId("orden-paso-cita")).toHaveTextContent("La estamos revisando");
    expect(screen.getByTestId("orden-paso-cita")).toHaveAttribute("data-done", "false");
    expect(screen.getByTestId("orden-servicio")).toHaveTextContent("Evaluación de intercomunicador Kocom");
    expect(screen.getByTestId("orden-direccion")).toHaveTextContent("Calle Duarte 12, Santo Domingo Este");
    expect(screen.getByTestId("orden-total")).toHaveTextContent("RD$1,420");
    expect(api.getTracking).toHaveBeenCalledWith("abc");
  });

  it("an approved appointment is shown as approved", async () => {
    api.getTracking.mockResolvedValue(order({ appointment: { date: "2026-12-23", start: "11:00", end: "12:00", status: "Approved" } }));
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu cita está aprobada");
    expect(screen.getByTestId("orden-paso-cita")).toHaveAttribute("data-done", "true");
    expect(screen.getByTestId("orden-paso-cita")).toHaveTextContent("Aprobada");
  });

  it("a cancelled or rejected appointment says so", async () => {
    api.getTracking.mockResolvedValue(order({ appointment: { date: "2026-12-23", start: "11:00", end: "12:00", status: "Cancelled" } }));
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu cita se canceló");
  });

  it("without appointment or charge, says the business will write to coordinate", async () => {
    api.getTracking.mockResolvedValue(order({ appointment: null, total: null }));
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu solicitud está pendiente");
    expect(screen.getByTestId("orden-mensaje")).toHaveTextContent("Te escribiremos para coordinar la visita.");
    expect(screen.queryByTestId("orden-total")).not.toBeInTheDocument();
  });

  it("SEG-01: an unknown link says so without hints", async () => {
    api.getTracking.mockRejectedValue(new ApiError("ORDEN_NO_ENCONTRADA", "No encontramos esa orden. Revisa el enlace que te enviamos por correo."));
    render(<OrderTracking code="zzz" />);

    expect(await screen.findByTestId("orden-no-encontrada")).toHaveTextContent("No encontramos esa orden");
    expect(screen.queryByTestId("orden-reintentar")).not.toBeInTheDocument();
  });

  it("another error offers a retry", async () => {
    api.getTracking.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio.")).mockResolvedValue(order());
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-error")).toHaveTextContent("No hay conexión");
    await userEvent.click(screen.getByTestId("orden-reintentar"));

    expect(await screen.findByTestId("orden-numero")).toBeInTheDocument();
  });

  it("shows a loading state first", () => {
    api.getTracking.mockReturnValue(new Promise(() => {}));
    render(<OrderTracking code="abc" />);
    expect(screen.getByTestId("orden-cargando")).toBeInTheDocument();
  });
});
