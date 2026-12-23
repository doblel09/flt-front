import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { OrderDetailDto } from "@/lib/api/types";
import { OrderDetail } from "./OrderDetail";

const api = vi.hoisted(() => ({
  getOrder: vi.fn(), approveAppointment: vi.fn(), rejectAppointment: vi.fn(), proposeAppointment: vi.fn(), addOrderNote: vi.fn(),
  evaluateOrder: vi.fn(), registerPayment: vi.fn(), closeOrder: vi.fn(), findSlots: vi.fn(),
}));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const detail = (change: Partial<OrderDetailDto> = {}): OrderDetailDto => ({
  id: "o1", number: "0001", status: "Pending", service: "Evaluación de intercomunicador", brand: "Kocom", model: "KS-100",
  symptoms: ["NoRing", "NoAudio"], description: null, propertyType: "House",
  customer: { name: "Ana Pérez", phone: "8095550100", email: "ana@correo.com" },
  address: "Calle Duarte 12", city: "Santo Domingo Este", reference: "Portón negro", latitude: 18.48, longitude: -69.83,
  distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, paymentMethod: "Cash",
  appointment: { id: "a1", date: "2026-12-23", start: "11:00", end: "12:00", status: "Pending", reason: null, proposalExpiresAt: null, requestedDate: null, requestedStart: null },
  photoUrls: [], notes: [], payments: [], createdAt: "2026-12-22T20:10:00Z", dataErasedAt: null, ...change,
});
const approved = () => detail({ status: "Confirmed", appointment: { ...detail().appointment!, status: "Approved" } });

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
});

describe("OrderDetail", () => {
  it("shows the appointment, the equipment, the customer and the charge", async () => {
    api.getOrder.mockResolvedValue(detail({ photoUrls: ["https://files.example/a.png"], notes: [{ id: "n1", text: "Llamar antes.", author: "Equipo", createdAt: "2026-12-22T21:00:00Z" }] }));
    render(<OrderDetail id="o1" />);

    expect(await screen.findByTestId("detalle-numero")).toHaveTextContent("Orden 0001");
    expect(screen.getByTestId("detalle-titulo")).toHaveTextContent("Evaluación de intercomunicador para Ana Pérez");
    expect(screen.getByTestId("detalle-estado")).toHaveTextContent("Pendiente");
    expect(screen.getByTestId("detalle-cita")).toHaveTextContent("Miércoles 23, 11:00 a. m. a 12:00 p. m.");
    expect(screen.getByTestId("detalle-equipo")).toHaveTextContent("Kocom, KS-100");
    expect(screen.getByTestId("detalle-sintomas")).toHaveTextContent("No suena al tocar el timbre; No se escucha o se oye mal");
    expect(screen.getByTestId("detalle-inmueble")).toHaveTextContent("Casa");
    expect(screen.getByTestId("detalle-fotos").querySelectorAll("img")).toHaveLength(1);
    expect(screen.getByTestId("detalle-nota-n1")).toHaveTextContent("Llamar antes.");
    expect(screen.getByTestId("detalle-cliente-celular")).toHaveTextContent("8095550100");
    expect(screen.getByTestId("detalle-cobro-evaluacion")).toHaveTextContent("RD$1,000");
    expect(screen.getByTestId("detalle-cobro-distancia")).toHaveTextContent("Distancia, 8.4 km");
    expect(screen.getByTestId("detalle-cobro-total")).toHaveTextContent("RD$1,420");
    expect(screen.getByTestId("detalle-pago-metodo")).toHaveTextContent("Efectivo, al recibir la visita");
  });

  it("an order without appointment says to coordinate with the customer and offers no answer buttons", async () => {
    api.getOrder.mockResolvedValue(detail({ appointment: null, total: null, distanceKm: null }));
    render(<OrderDetail id="o1" />);

    expect(await screen.findByTestId("detalle-sin-cita")).toBeInTheDocument();
    expect(screen.getByTestId("detalle-sin-cobro")).toBeInTheDocument();
    expect(screen.queryByTestId("detalle-aprobar")).not.toBeInTheDocument();
  });

  it("CIT-07: approving updates the order", async () => {
    api.getOrder.mockResolvedValue(detail());
    api.approveAppointment.mockResolvedValue(approved());
    render(<OrderDetail id="o1" />);

    await userEvent.click(await screen.findByTestId("detalle-aprobar"));

    expect(api.approveAppointment).toHaveBeenCalledWith("o1");
    expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("Confirmada");
    expect(screen.queryByTestId("detalle-aprobar")).not.toBeInTheDocument();
  });

  it("CIT-07: rejecting needs a reason before asking the server", async () => {
    api.getOrder.mockResolvedValue(detail());
    api.rejectAppointment.mockResolvedValue(detail({ status: "Cancelled", appointment: { ...detail().appointment!, status: "Rejected", reason: "Sin técnico." } }));
    render(<OrderDetail id="o1" />);

    await userEvent.click(await screen.findByTestId("detalle-rechazar"));
    await userEvent.click(screen.getByTestId("detalle-rechazo-confirmar"));
    expect(await screen.findByTestId("detalle-rechazo-motivo-error")).toHaveTextContent("Escribe el motivo");
    expect(api.rejectAppointment).not.toHaveBeenCalled();

    await userEvent.type(screen.getByTestId("detalle-rechazo-motivo"), "  Sin técnico.  ");
    await userEvent.click(screen.getByTestId("detalle-rechazo-confirmar"));

    expect(api.rejectAppointment).toHaveBeenCalledWith("o1", "Sin técnico.");
    expect(await screen.findByTestId("detalle-cita-estado")).toHaveTextContent("Rechazada. Motivo: Sin técnico.");
    expect(screen.getByTestId("detalle-estado")).toHaveTextContent("Cancelada");
  });

  it("CIT-08: proposing picks a day and an hour among the free ones", async () => {
    api.getOrder.mockResolvedValue(detail());
    api.findSlots.mockResolvedValue({ status: "Covered", days: [{ date: "2026-12-24", slots: [{ start: "09:00", end: "10:00" }, { start: "14:00", end: "15:00" }] }, { date: "2026-12-25", slots: [] }] });
    api.proposeAppointment.mockResolvedValue(detail({ appointment: { ...detail().appointment!, status: "Proposed", date: "2026-12-24", start: "14:00", end: "15:00", requestedDate: "2026-12-23", requestedStart: "11:00", proposalExpiresAt: "2026-12-24T15:00:00Z" } }));
    render(<OrderDetail id="o1" />);

    await userEvent.click(await screen.findByTestId("detalle-proponer"));
    expect(api.findSlots).toHaveBeenCalledWith(18.48, -69.83);
    expect(screen.getByTestId("detalle-propuesta-enviar")).toBeDisabled();
    const day = await screen.findByTestId("detalle-propuesta-dia");
    expect(day.querySelectorAll("option")).toHaveLength(2); // el día sin horas no se ofrece
    await userEvent.selectOptions(day, "2026-12-24");
    await userEvent.click(screen.getByTestId("detalle-propuesta-hora-14:00"));
    await userEvent.click(screen.getByTestId("detalle-propuesta-enviar"));

    expect(api.proposeAppointment).toHaveBeenCalledWith("o1", "2026-12-24", "14:00");
    expect(await screen.findByTestId("detalle-cita-estado")).toHaveTextContent("Se propuso otra hora (pidió Miércoles 23, 11:00 a. m.). Esperando la respuesta del cliente hasta");
    expect(screen.queryByTestId("detalle-aprobar")).not.toBeInTheDocument();
  });

  it("CIT-08: with no free hours it says so", async () => {
    api.getOrder.mockResolvedValue(detail());
    api.findSlots.mockResolvedValue({ status: "Covered", days: [{ date: "2026-12-24", slots: [] }] });
    render(<OrderDetail id="o1" />);

    await userEvent.click(await screen.findByTestId("detalle-proponer"));

    expect(await screen.findByTestId("detalle-propuesta-vacia")).toBeInTheDocument();
  });

  it("shows a server error without changing the screen", async () => {
    api.getOrder.mockResolvedValue(detail());
    api.approveAppointment.mockRejectedValue(new ApiError("ESTADO_INVALIDO", "Solo se aprueba una cita pendiente."));
    render(<OrderDetail id="o1" />);

    await userEvent.click(await screen.findByTestId("detalle-aprobar"));

    expect(await screen.findByTestId("detalle-error")).toHaveTextContent("Solo se aprueba una cita pendiente.");
    expect(screen.getByTestId("detalle-estado")).toHaveTextContent("Pendiente");
  });

  it("REP-04: internal notes are saved and shown", async () => {
    api.getOrder.mockResolvedValue(detail());
    api.addOrderNote.mockResolvedValue(detail({ notes: [{ id: "n1", text: "Llamar antes.", author: "Equipo", createdAt: "2026-12-22T21:00:00Z" }] }));
    render(<OrderDetail id="o1" />);

    expect(await screen.findByTestId("detalle-nota-guardar")).toBeDisabled();
    await userEvent.type(screen.getByTestId("detalle-nota"), " Llamar antes. ");
    await userEvent.click(screen.getByTestId("detalle-nota-guardar"));

    expect(api.addOrderNote).toHaveBeenCalledWith("o1", "Llamar antes.");
    expect(await screen.findByTestId("detalle-nota-n1")).toHaveTextContent("Llamar antes.");
    expect(screen.getByTestId("detalle-nota")).toHaveValue("");
  });

  it("REP-04: a confirmed order is marked as evaluated with its notes and no price", async () => {
    api.getOrder.mockResolvedValue(approved());
    api.evaluateOrder.mockResolvedValue(detail({ status: "Evaluated" }));
    render(<OrderDetail id="o1" />);

    await userEvent.type(await screen.findByTestId("detalle-evaluar-nota"), "Cambiar la fuente.");
    expect(screen.queryByText(/precio/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("detalle-evaluar"));

    expect(api.evaluateOrder).toHaveBeenCalledWith("o1", "Cambiar la fuente.");
    expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("Evaluada");
    expect(screen.queryByTestId("detalle-evaluar")).not.toBeInTheDocument();
  });

  it("REP-05: paying defaults to the total, and closing without payment shows the server's answer", async () => {
    api.getOrder.mockResolvedValue(detail({ status: "Evaluated" }));
    api.closeOrder.mockRejectedValue(new ApiError("PAGO_REQUERIDO", "Registra el pago antes de cerrar la orden."));
    api.registerPayment.mockResolvedValue(detail({ status: "Evaluated", payments: [{ id: "p1", amount: 1420, method: "Cash", createdAt: "2026-12-23T16:00:00Z" }] }));
    render(<OrderDetail id="o1" />);

    await userEvent.click(await screen.findByTestId("detalle-cerrar"));
    expect(await screen.findByTestId("detalle-error")).toHaveTextContent("Registra el pago antes de cerrar la orden.");
    expect(screen.getByTestId("detalle-estado")).toHaveTextContent("Evaluada");

    await userEvent.click(screen.getByTestId("detalle-pago-registrar"));
    expect(api.registerPayment).toHaveBeenCalledWith("o1", 1420);
    expect(await screen.findByTestId("detalle-pago-p1")).toHaveTextContent("RD$1,420");
    expect(screen.queryByTestId("detalle-pago-registrar")).not.toBeInTheDocument();
  });

  it("REP-05: a closed order shows closed", async () => {
    api.getOrder.mockResolvedValue(detail({ status: "Evaluated", payments: [{ id: "p1", amount: 1420, method: "Cash", createdAt: "2026-12-23T16:00:00Z" }] }));
    api.closeOrder.mockResolvedValue(detail({ status: "Closed", payments: [{ id: "p1", amount: 1420, method: "Cash", createdAt: "2026-12-23T16:00:00Z" }] }));
    render(<OrderDetail id="o1" />);

    await userEvent.click(await screen.findByTestId("detalle-cerrar"));

    expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("Cerrada");
    expect(screen.queryByTestId("detalle-cerrar")).not.toBeInTheDocument();
  });

  it("FAC-01: an evaluated order offers «Crear factura» with its id; a pending one does not", async () => {
    api.getOrder.mockResolvedValue(detail({ status: "Evaluated" }));
    const { unmount } = render(<OrderDetail id="o1" />);
    expect(await screen.findByTestId("detalle-crear-factura")).toHaveAttribute("href", "/panel/facturas/nueva?orderId=o1");
    unmount();

    api.getOrder.mockResolvedValue(detail());
    render(<OrderDetail id="o1" />);
    await screen.findByTestId("detalle-numero");
    expect(screen.queryByTestId("detalle-crear-factura")).not.toBeInTheDocument();
  });

  it("an invalid payment amount is not sent", async () => {
    api.getOrder.mockResolvedValue(approved());
    render(<OrderDetail id="o1" />);

    await userEvent.type(await screen.findByTestId("detalle-pago-monto"), "abc");
    await userEvent.click(screen.getByTestId("detalle-pago-registrar"));

    expect(await screen.findByTestId("detalle-error")).toHaveTextContent("Escribe el monto recibido");
    expect(api.registerPayment).not.toHaveBeenCalled();
  });

  it("shows loading, then an error with retry", async () => {
    api.getOrder.mockRejectedValueOnce(new ApiError("NO_ENCONTRADA", "No encontramos esa orden.")).mockResolvedValue(detail());
    render(<OrderDetail id="o1" />);
    expect(screen.getByTestId("detalle-cargando")).toBeInTheDocument();

    expect(await screen.findByTestId("detalle-error-carga")).toHaveTextContent("No encontramos esa orden.");
    await userEvent.click(screen.getByTestId("detalle-reintentar"));

    expect(await screen.findByTestId("detalle-numero")).toBeInTheDocument();
  });

  describe("compra de equipos (021)", () => {
    const equipment = (change: Partial<OrderDetailDto> = {}) =>
      detail({
        type: "Equipment", service: "Compra de equipos con instalación", brand: "", model: null, symptoms: [], propertyType: "House",
        baseFee: 0, distanceKm: 8.4, distanceFee: 420, total: 13420, lines: [{ name: "Videoportero para casa", quantity: 2, unitPrice: 6500, subtotal: 13000 }], ...change,
      });

    it("shows the lines, the distance and the total, with no base fee, repair data or evaluation", async () => {
      api.getOrder.mockResolvedValue(equipment({ status: "Confirmed", appointment: { ...detail().appointment!, status: "Approved" } }));
      render(<OrderDetail id="o1" />);

      expect(await screen.findByTestId("detalle-titulo")).toHaveTextContent("Compra de equipos con instalación para Ana Pérez");
      expect(screen.getByTestId("detalle-linea-0")).toHaveTextContent("Videoportero para casa");
      expect(screen.getByTestId("detalle-linea-0")).toHaveTextContent("2 × RD$6,500");
      expect(screen.getByTestId("detalle-linea-0")).toHaveTextContent("RD$13,000");
      expect(screen.getByTestId("detalle-cobro-equipos")).toHaveTextContent("RD$13,000");
      expect(screen.getByTestId("detalle-cobro-distancia")).toHaveTextContent("Distancia, 8.4 km");
      expect(screen.getByTestId("detalle-cobro-total")).toHaveTextContent("RD$13,420");
      expect(screen.queryByTestId("detalle-cobro-evaluacion")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-equipo")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-sintomas")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-evaluar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-cerrar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-pago-registrar")).not.toBeInTheDocument();
    });

    it("still lets the team approve, reject and propose another hour", async () => {
      api.getOrder.mockResolvedValue(equipment());
      render(<OrderDetail id="o1" />);

      expect(await screen.findByTestId("detalle-aprobar")).toBeInTheDocument();
      expect(screen.getByTestId("detalle-rechazar")).toBeInTheDocument();
      expect(screen.getByTestId("detalle-proponer")).toBeInTheDocument();
    });

    it("never offers to evaluate or close even in an evaluated state", async () => {
      api.getOrder.mockResolvedValue(equipment({ status: "Evaluated" }));
      render(<OrderDetail id="o1" />);

      await screen.findByTestId("detalle-titulo");
      expect(screen.queryByTestId("detalle-cerrar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-crear-factura")).not.toBeInTheDocument();
    });
  });
});
