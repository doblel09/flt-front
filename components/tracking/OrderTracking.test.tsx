import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { TrackingDto } from "@/lib/api/types";
import { OrderTracking } from "./OrderTracking";

const api = vi.hoisted(() => ({ getTracking: vi.fn(), respondToProposal: vi.fn(), cancelAppointment: vi.fn(), uploadProof: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const order = (change: Partial<TrackingDto> = {}): TrackingDto => ({
  number: "0001", status: "Pending", service: "Evaluación de intercomunicador", brand: "Kocom", address: "Calle Duarte 12", city: "Santo Domingo Este",
  total: 1420, paymentMethod: "Cash", createdAt: "2026-12-22T20:10:00Z",
  appointment: { date: "2026-12-23", start: "11:00", end: "12:00", status: "Pending" }, canCancel: true, whatsApp: "18095550100", ...change,
});

beforeEach(() => {
  api.getTracking.mockReset();
  api.respondToProposal.mockReset();
  api.cancelAppointment.mockReset();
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

  describe("otra hora propuesta (CIT-08)", () => {
    const proposed = (change: Partial<TrackingDto> = {}) =>
      order({
        appointment: {
          date: "2026-12-24", start: "14:00", end: "15:00", status: "Proposed", expiresAt: "2026-12-24T15:00:00Z", requestedDate: "2026-12-23", requestedStart: "11:00",
        },
        canCancel: false, whatsApp: null, ...change,
      });

    it("shows the proposed hour, the one that was asked and the two answers", async () => {
      api.getTracking.mockResolvedValue(proposed());
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Te proponemos otra hora");
      expect(screen.getByTestId("orden-mensaje")).toHaveTextContent("No podemos llegar el miércoles 23 a las 11:00 a. m. ¿Te sirve esta?");
      expect(screen.getByTestId("orden-propuesta-hora")).toHaveTextContent("Jueves 24, 2:00 p. m.");
      expect(screen.getByTestId("orden-propuesta")).toHaveTextContent("Apartamos esta hora para ti durante 24 horas.");
      expect(screen.getByTestId("orden-paso-cita")).toHaveTextContent("Esperamos tu respuesta");
      expect(screen.queryByTestId("orden-cancelar")).not.toBeInTheDocument();
    });

    it("accepting shows the approved appointment", async () => {
      api.getTracking.mockResolvedValue(proposed());
      api.respondToProposal.mockResolvedValue(order({ status: "Confirmed", appointment: { date: "2026-12-24", start: "14:00", end: "15:00", status: "Approved" } }));
      render(<OrderTracking code="abc" />);

      await userEvent.click(await screen.findByTestId("orden-aceptar"));

      expect(api.respondToProposal).toHaveBeenCalledWith("abc", true);
      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu cita está aprobada");
      expect(screen.queryByTestId("orden-propuesta")).not.toBeInTheDocument();
    });

    it("declining asks the server and shows the cancelled appointment", async () => {
      api.getTracking.mockResolvedValue(proposed());
      api.respondToProposal.mockResolvedValue(order({ status: "Cancelled", appointment: { date: "2026-12-24", start: "14:00", end: "15:00", status: "Cancelled" }, canCancel: false }));
      render(<OrderTracking code="abc" />);

      await userEvent.click(await screen.findByTestId("orden-rechazar"));

      expect(api.respondToProposal).toHaveBeenCalledWith("abc", false);
      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu cita se canceló");
    });

    it("an error answering is shown and the choice stays", async () => {
      api.getTracking.mockResolvedValue(proposed());
      api.respondToProposal.mockRejectedValue(new ApiError("PROPUESTA_VENCIDA", "La hora propuesta ya venció."));
      render(<OrderTracking code="abc" />);

      await userEvent.click(await screen.findByTestId("orden-aceptar"));

      expect(await screen.findByTestId("orden-accion-error")).toHaveTextContent("La hora propuesta ya venció.");
      expect(screen.getByTestId("orden-aceptar")).toBeEnabled();
    });

    it("an expired proposal says so and offers WhatsApp", async () => {
      api.getTracking.mockResolvedValue(
        order({ appointment: { date: "2026-12-24", start: "14:00", end: "15:00", status: "Expired" }, canCancel: false, whatsApp: "18095550100" }),
      );
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("La hora propuesta venció");
      expect(screen.getByTestId("orden-whatsapp")).toHaveAttribute("href", "https://wa.me/18095550100");
      expect(screen.queryByTestId("orden-aceptar")).not.toBeInTheDocument();
    });
  });

  describe("cancelar la cita (CIT-09)", () => {
    it("offers to cancel up to 6 hours before and asks to confirm", async () => {
      api.getTracking.mockResolvedValue(order());
      api.cancelAppointment.mockResolvedValue(order({ status: "Cancelled", appointment: { date: "2026-12-23", start: "11:00", end: "12:00", status: "Cancelled" }, canCancel: false }));
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-cancelar-ayuda")).toHaveTextContent("Puedes cancelar hasta 6 horas antes.");
      await userEvent.click(screen.getByTestId("orden-cancelar"));
      expect(api.cancelAppointment).not.toHaveBeenCalled();
      await userEvent.click(screen.getByTestId("orden-cancelar-confirmar"));

      expect(api.cancelAppointment).toHaveBeenCalledWith("abc");
      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu cita se canceló");
    });

    it("backing out of the confirmation keeps the appointment", async () => {
      api.getTracking.mockResolvedValue(order());
      render(<OrderTracking code="abc" />);

      await userEvent.click(await screen.findByTestId("orden-cancelar"));
      await userEvent.click(screen.getByTestId("orden-cancelar-volver"));

      expect(screen.queryByTestId("orden-cancelar-confirmar")).not.toBeInTheDocument();
      expect(api.cancelAppointment).not.toHaveBeenCalled();
    });

    it("with less than 6 hours it cannot be cancelled and shows WhatsApp", async () => {
      api.getTracking.mockResolvedValue(order({ canCancel: false, whatsApp: "18095550100" }));
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-cancelar-ayuda")).toHaveTextContent("Ya no puedes cancelar desde aquí");
      expect(screen.queryByTestId("orden-cancelar")).not.toBeInTheDocument();
      expect(screen.getByTestId("orden-whatsapp")).toHaveAttribute("href", "https://wa.me/18095550100");
    });

    it("without a business WhatsApp it only explains", async () => {
      api.getTracking.mockResolvedValue(order({ canCancel: false, whatsApp: null }));
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-cancelar-ayuda")).toBeInTheDocument();
      expect(screen.queryByTestId("orden-whatsapp")).not.toBeInTheDocument();
    });

    it("a late-cancel answer from the server reloads the screen with WhatsApp", async () => {
      api.getTracking.mockResolvedValueOnce(order()).mockResolvedValue(order({ canCancel: false, whatsApp: "18095550100" }));
      api.cancelAppointment.mockRejectedValue(new ApiError("CANCELACION_FUERA_DE_PLAZO", "Ya no puedes cancelar desde aquí: faltan menos de 6 horas.", undefined, { whatsApp: "18095550100" }));
      render(<OrderTracking code="abc" />);

      await userEvent.click(await screen.findByTestId("orden-cancelar"));
      await userEvent.click(screen.getByTestId("orden-cancelar-confirmar"));

      expect(await screen.findByTestId("orden-whatsapp")).toBeInTheDocument();
      expect(screen.queryByTestId("orden-cancelar")).not.toBeInTheDocument();
    });

    it("a cancelled order has nothing left to cancel", async () => {
      api.getTracking.mockResolvedValue(order({ status: "Cancelled", appointment: { date: "2026-12-23", start: "11:00", end: "12:00", status: "Cancelled" }, canCancel: false, whatsApp: "1809" }));
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu cita se canceló");
      expect(screen.queryByTestId("orden-cancelar-ayuda")).not.toBeInTheDocument();
    });
  });

  describe("después de la visita", () => {
    it("an evaluated order and a closed one show their progress", async () => {
      api.getTracking.mockResolvedValue(order({ status: "Evaluated", canCancel: false, appointment: { date: "2026-12-23", start: "11:00", end: "12:00", status: "Approved" } }));
      const { unmount } = render(<OrderTracking code="abc" />);
      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Ya revisamos tu equipo");
      expect(screen.getByTestId("orden-paso-visita")).toHaveAttribute("data-done", "true");
      expect(screen.getByTestId("orden-paso-cerrada")).toHaveAttribute("data-done", "false");
      unmount();

      api.getTracking.mockResolvedValue(order({ status: "Closed", canCancel: false, appointment: { date: "2026-12-23", start: "11:00", end: "12:00", status: "Approved" } }));
      render(<OrderTracking code="abc" />);
      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu orden está cerrada");
      expect(screen.getByTestId("orden-paso-cerrada")).toHaveAttribute("data-done", "true");
      expect(screen.queryByTestId("orden-cancelar-ayuda")).not.toBeInTheDocument();
    });
  });

  describe("compra de equipos (021)", () => {
    const equipment = (change: Partial<TrackingDto> = {}) =>
      order({
        type: "Equipment", service: "Compra de equipos con instalación", brand: "", total: 13000, distanceKm: 8.4, distanceFee: 0,
        lines: [{ name: "Videoportero para casa", quantity: 2, unitPrice: 6500, subtotal: 13000 }], ...change,
      });

    it("shows the lines with the price of the moment, the distance and the total", async () => {
      api.getTracking.mockResolvedValue(equipment());
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-servicio")).toHaveTextContent("Compra de equipos con instalación");
      expect(screen.getByTestId("orden-servicio")).not.toHaveTextContent("Kocom");
      expect(screen.getByTestId("orden-linea-0")).toHaveTextContent("Videoportero para casa");
      expect(screen.getByTestId("orden-linea-0")).toHaveTextContent("2 × RD$6,500");
      expect(screen.getByTestId("orden-linea-0")).toHaveTextContent("RD$13,000");
      expect(screen.queryByTestId("orden-distancia")).not.toBeInTheDocument();
      expect(screen.queryByText(/distancia/i)).not.toBeInTheDocument();
      expect(screen.getByTestId("orden-total")).toHaveTextContent("RD$13,000");
    });

    it("keeps the distance fee of an older equipment order that was charged one", async () => {
      api.getTracking.mockResolvedValue(equipment({ distanceFee: 420, total: 13420 }));
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-distancia")).toHaveTextContent("8.4 km");
      expect(screen.getByTestId("orden-distancia")).toHaveTextContent("RD$420");
      expect(screen.getByTestId("orden-total")).toHaveTextContent("RD$13,420");
    });

    it("talks about the installation, not about an evaluation visit", async () => {
      api.getTracking.mockResolvedValue(equipment());
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-paso-visita")).toHaveTextContent("Instalación");
      expect(screen.getByTestId("orden-paso-visita")).not.toHaveTextContent("evaluación");
    });

    it("022: on the way shows «En camino» done and the installation still to come, with no amounts about payments", async () => {
      api.getTracking.mockResolvedValue(equipment({ status: "EnRoute" }));
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Vamos en camino");
      expect(screen.getByTestId("orden-paso-cita")).toHaveAttribute("data-done", "true");
      expect(screen.getByTestId("orden-paso-camino")).toHaveTextContent("En camino");
      expect(screen.getByTestId("orden-paso-camino")).toHaveAttribute("data-done", "true");
      expect(screen.getByTestId("orden-paso-visita")).toHaveAttribute("data-done", "false");
      expect(screen.getByTestId("orden-paso-cerrada")).toHaveAttribute("data-done", "false");
      expect(screen.queryByTestId("orden-cancelar")).not.toBeInTheDocument();
      expect(screen.queryByText(/saldo|pago inicial/i)).not.toBeInTheDocument();
    });

    it("022: installed shows «Instalada» done and the order still open", async () => {
      api.getTracking.mockResolvedValue(equipment({ status: "Installed" }));
      render(<OrderTracking code="abc" />);

      expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tus equipos están instalados");
      expect(screen.getByTestId("orden-paso-camino")).toHaveAttribute("data-done", "true");
      expect(screen.getByTestId("orden-paso-visita")).toHaveAttribute("data-done", "true");
      expect(screen.getByTestId("orden-paso-visita")).toHaveTextContent("Instalada");
      expect(screen.getByTestId("orden-paso-cerrada")).toHaveAttribute("data-done", "false");
    });

    it("022: a repair has no «En camino» step", async () => {
      api.getTracking.mockResolvedValue(order());
      render(<OrderTracking code="abc" />);

      await screen.findByTestId("orden-numero");
      expect(screen.queryByTestId("orden-paso-camino")).not.toBeInTheDocument();
    });

    it("keeps the repair view free of equipment lines", async () => {
      api.getTracking.mockResolvedValue(order());
      render(<OrderTracking code="abc" />);

      await screen.findByTestId("orden-numero");
      expect(screen.queryByTestId("orden-linea-0")).not.toBeInTheDocument();
      expect(screen.queryByTestId("orden-distancia")).not.toBeInTheDocument();
      expect(screen.getByTestId("orden-paso-visita")).toHaveTextContent("Visita de evaluación");
    });
  });
});

// 025: Mi orden de una compra de electrónicos.
describe("OrderTracking — electronics order (025)", () => {
  const store = (change: Partial<TrackingDto> = {}): TrackingDto => ({
    number: "0007", status: "Pending", service: "Compra de electrónicos", brand: "", address: "", city: "", total: 64000, paymentMethod: "Cash",
    createdAt: "2026-12-22T20:10:00Z", appointment: null, canCancel: true, whatsApp: "18095550100", type: "Store",
    lines: [{ name: "Laptop Lenovo", quantity: 2, unitPrice: 32000, subtotal: 64000 }],
    pickup: { pointName: "Punto Centro", pointAddress: "Calle 1", date: "2026-12-24", start: "10:00", end: "11:00" }, transferAccounts: null, ...change,
  });

  it("shows the service, the pickup point and hour, the lines and the total, with no appointment or address", async () => {
    api.getTracking.mockResolvedValue(store());
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-numero")).toHaveTextContent("Orden 0007");
    expect(screen.getByTestId("orden-titulo")).toHaveTextContent("Tu orden espera que la recojas");
    expect(screen.getByTestId("orden-mensaje")).toHaveTextContent("jueves 24, 10:00 a. m.");
    expect(screen.getByTestId("orden-servicio")).toHaveTextContent("Compra de electrónicos");
    expect(screen.getByTestId("orden-punto")).toHaveTextContent("Punto Centro");
    expect(screen.getByTestId("orden-punto-direccion")).toHaveTextContent("Calle 1");
    expect(screen.getByTestId("orden-hora-recogida")).toHaveTextContent("Jueves 24, 10:00 a. m. a 11:00 a. m.");
    expect(screen.getByTestId("orden-linea-0")).toHaveTextContent("Laptop Lenovo 2 × RD$32,000");
    expect(screen.getByTestId("orden-total")).toHaveTextContent("RD$64,000");
    expect(screen.getByTestId("orden-pago")).toHaveTextContent("Efectivo, al recoger");
    expect(screen.queryByTestId("orden-direccion")).not.toBeInTheDocument();
    expect(screen.queryByTestId("orden-paso-cita")).not.toBeInTheDocument();
    expect(screen.queryByTestId("orden-cuentas")).not.toBeInTheDocument();
  });

  it("TIE-02: with a pending transfer it shows the bank accounts", async () => {
    api.getTracking.mockResolvedValue(store({ paymentMethod: "Transfer", transferAccounts: { accounts: [{ bank: "Banco Uno", holder: "FLT", number: "000-1" }] } }));
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-cuenta-0")).toHaveTextContent("Banco Uno");
    expect(screen.getByTestId("orden-pago")).toHaveTextContent("Transferencia");
  });

  it("cancels with a confirmation (the stock returns on the server) and shows the order as cancelled", async () => {
    api.getTracking.mockResolvedValue(store());
    api.cancelAppointment.mockResolvedValue(store({ status: "Cancelled", canCancel: false }));
    render(<OrderTracking code="abc" />);

    await userEvent.click(await screen.findByTestId("orden-cancelar"));
    expect(screen.getByTestId("orden-cancelar-ayuda")).toHaveTextContent("hasta 6 horas antes de la hora de recogida");
    await userEvent.click(screen.getByTestId("orden-cancelar-confirmar"));

    expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu orden se canceló");
    expect(api.cancelAppointment).toHaveBeenCalledWith("abc");
    expect(screen.queryByTestId("orden-cancelar")).not.toBeInTheDocument();
  });

  it("keeping the order closes the confirmation without calling the API", async () => {
    api.getTracking.mockResolvedValue(store());
    render(<OrderTracking code="abc" />);

    await userEvent.click(await screen.findByTestId("orden-cancelar"));
    await userEvent.click(screen.getByTestId("orden-cancelar-volver"));

    expect(api.cancelAppointment).not.toHaveBeenCalled();
    expect(screen.getByTestId("orden-cancelar")).toBeInTheDocument();
  });

  it("less than 6 hours before the pickup it cannot be cancelled here and offers WhatsApp", async () => {
    api.getTracking.mockResolvedValue(store({ canCancel: false }));
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-cancelar-ayuda")).toHaveTextContent("menos de 6 horas");
    expect(screen.queryByTestId("orden-cancelar")).not.toBeInTheDocument();
    expect(screen.getByTestId("orden-whatsapp")).toHaveAttribute("href", "https://wa.me/18095550100");
  });

  it("shows the message of the server when the cancellation is late and reads the order again", async () => {
    api.getTracking.mockResolvedValueOnce(store()).mockResolvedValueOnce(store({ canCancel: false }));
    api.cancelAppointment.mockRejectedValue(new ApiError("CANCELACION_FUERA_DE_PLAZO", "Ya no puedes cancelar."));
    render(<OrderTracking code="abc" />);

    await userEvent.click(await screen.findByTestId("orden-cancelar"));
    await userEvent.click(screen.getByTestId("orden-cancelar-confirmar"));

    expect(await screen.findByTestId("orden-accion-error")).toHaveTextContent("Ya no puedes cancelar.");
    expect(api.getTracking).toHaveBeenCalledTimes(2);
  });
});

// 026: el comprobante en Mi orden.
describe("OrderTracking — proof (026)", () => {
  const store = (change: Partial<TrackingDto> = {}): TrackingDto => ({
    number: "0007", status: "Pending", service: "Compra de electrónicos", brand: "", address: "", city: "", total: 64000, paymentMethod: "Transfer",
    createdAt: "2026-12-22T20:10:00Z", appointment: null, canCancel: true, whatsApp: null, type: "Store",
    lines: [{ name: "Laptop Lenovo", quantity: 2, unitPrice: 32000, subtotal: 64000 }],
    pickup: { pointName: "Punto Centro", pointAddress: "Calle 1", date: "2026-12-24", start: "10:00", end: "11:00" },
    transferAccounts: { accounts: [{ bank: "Banco Uno", holder: "FLT", number: "000-1" }] }, proof: { canUpload: true, status: null, rejectionReason: null, uploadedAt: null }, ...change,
  });

  it("a store order paid by transfer offers to upload the proof and shows the new state after uploading", async () => {
    api.getTracking.mockResolvedValue(store());
    api.uploadProof.mockResolvedValue(store({ proof: { canUpload: true, status: "PendingReview", rejectionReason: null, uploadedAt: "2026-12-22T21:00:00Z" } }));
    render(<OrderTracking code="abc" />);

    await userEvent.upload(await screen.findByTestId("orden-comprobante-input"), new File([new Uint8Array(100)], "p.png", { type: "image/png" }));

    expect(await screen.findByTestId("orden-comprobante-estado")).toHaveTextContent("Lo estamos revisando");
  });

  it("an order paid in cash has no proof card", async () => {
    api.getTracking.mockResolvedValue(store({ paymentMethod: "Cash", proof: null }));
    render(<OrderTracking code="abc" />);

    await screen.findByTestId("orden-numero");
    expect(screen.queryByTestId("orden-comprobante")).not.toBeInTheDocument();
  });

  it("a delivered store order says Entregada", async () => {
    api.getTracking.mockResolvedValue(store({ status: "Closed", canCancel: false, proof: { canUpload: false, status: "Approved", rejectionReason: null, uploadedAt: "2026-12-22T21:00:00Z" } }));
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-titulo")).toHaveTextContent("Tu orden fue entregada");
    expect(screen.getByTestId("orden-paso-recogida")).toHaveTextContent("Entregada");
  });

  it("an equipment order paid by transfer also shows the proof card", async () => {
    api.getTracking.mockResolvedValue(order({ type: "Equipment", paymentMethod: "Transfer", proof: { canUpload: true, status: "Rejected", rejectionReason: "Borroso.", uploadedAt: "2026-12-22T21:00:00Z" } }));
    render(<OrderTracking code="abc" />);

    expect(await screen.findByTestId("orden-comprobante-motivo")).toHaveTextContent("Borroso.");
  });
});
