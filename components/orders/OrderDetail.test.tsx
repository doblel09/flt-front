import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { SessionContext } from "@/lib/auth/SessionProvider";
import type { Role } from "@/lib/api/types";
import type { OrderDetailDto } from "@/lib/api/types";
import { OrderDetail } from "./OrderDetail";

const api = vi.hoisted(() => ({
  getOrder: vi.fn(), approveAppointment: vi.fn(), rejectAppointment: vi.fn(), proposeAppointment: vi.fn(), addOrderNote: vi.fn(),
  evaluateOrder: vi.fn(), registerPayment: vi.fn(), closeOrder: vi.fn(), findSlots: vi.fn(), registerInitialPayment: vi.fn(), changeOrderStatus: vi.fn(),
  getPickupPoints: vi.fn(), getPickupHours: vi.fn(), changeStorePickup: vi.fn(), cancelStoreOrder: vi.fn(), getProofFile: vi.fn(), verifyProof: vi.fn(), deliverOrder: vi.fn(), getOrderNotice: vi.fn(),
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
    expect(screen.getByTestId("detalle-pago-metodo")).toHaveTextContent("Efectivo, después de recibir la visita");
  });

  it("BOR-09: a chatbot order shows the Chatbot badge with text and the origin card", async () => {
    api.getOrder.mockResolvedValue(detail({ channel: "Chatbot" }));
    render(<OrderDetail id="o1" />);

    expect(await screen.findByTestId("orden-canal")).toHaveTextContent("Chatbot");
    expect(screen.getByTestId("orden-canal-texto")).toHaveTextContent("Chatbot");
    expect(screen.getByTestId("detalle-origen")).toHaveTextContent("Origen de la orden");
    expect(screen.getByTestId("detalle-origen")).toHaveTextContent("La preparó el chat y la completó el cliente en su enlace. Los datos los escribió él.");
  });

  it("BOR-09: a web order shows the Web badge and no origin card (also when the server sends no channel)", async () => {
    api.getOrder.mockResolvedValue(detail({ channel: "Web" }));
    const { unmount } = render(<OrderDetail id="o1" />);

    expect(await screen.findByTestId("orden-canal")).toHaveTextContent("Web");
    expect(screen.queryByTestId("detalle-origen")).not.toBeInTheDocument();
    expect(screen.queryByTestId("orden-canal-texto")).not.toBeInTheDocument();
    unmount();

    api.getOrder.mockResolvedValue(detail());
    render(<OrderDetail id="o1" />);
    expect(await screen.findByTestId("orden-canal")).toHaveTextContent("Web");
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
        baseFee: 0, distanceKm: 8.4, distanceFee: 0, total: 13000, lines: [{ name: "Videoportero para casa", quantity: 2, unitPrice: 6500, subtotal: 13000 }], ...change,
      });

    it("shows the lines, the distance and the total, with no base fee, repair data or evaluation", async () => {
      api.getOrder.mockResolvedValue(equipment({ status: "Confirmed", appointment: { ...detail().appointment!, status: "Approved" } }));
      render(<OrderDetail id="o1" />);

      expect(await screen.findByTestId("detalle-titulo")).toHaveTextContent("Compra de equipos con instalación para Ana Pérez");
      expect(screen.getByTestId("detalle-linea-0")).toHaveTextContent("Videoportero para casa");
      expect(screen.getByTestId("detalle-linea-0")).toHaveTextContent("2 × RD$6,500");
      expect(screen.getByTestId("detalle-linea-0")).toHaveTextContent("RD$13,000");
      expect(screen.getByTestId("detalle-cobro-equipos")).toHaveTextContent("RD$13,000");
      expect(screen.queryByTestId("detalle-cobro-distancia")).not.toBeInTheDocument();
      expect(screen.getByTestId("detalle-cobro-total")).toHaveTextContent("RD$13,000");
      expect(screen.queryByTestId("detalle-cobro-evaluacion")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-equipo")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-sintomas")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-evaluar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-cerrar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("detalle-pago-registrar")).not.toBeInTheDocument();
    });

    it("keeps the distance fee of an older equipment order that was charged one", async () => {
      api.getOrder.mockResolvedValue(equipment({ distanceFee: 420, total: 13420 }));
      render(<OrderDetail id="o1" />);

      expect(await screen.findByTestId("detalle-cobro-distancia")).toHaveTextContent("Distancia, 8.4 km");
      expect(screen.getByTestId("detalle-cobro-distancia")).toHaveTextContent("RD$420");
      expect(screen.getByTestId("detalle-cobro-total")).toHaveTextContent("RD$13,420");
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

    describe("pago inicial y saldo (022)", () => {
      const summary = (change: Partial<NonNullable<OrderDetailDto["paymentSummary"]>> = {}) => ({
        total: 13420, paid: 0, balance: 13420, initialAmount: null, invoiceId: null, invoiceNumber: null, invoiceStatus: null, ...change,
      });
      const approvedPurchase = (change: Partial<OrderDetailDto> = {}) =>
        equipment({ status: "Confirmed", appointment: { ...detail().appointment!, status: "Approved" }, paymentSummary: summary(), ...change });
      const paidInitial = (change: Partial<OrderDetailDto> = {}) =>
        approvedPurchase({
          paymentSummary: summary({ paid: 5000, balance: 8420, initialAmount: 5000, invoiceId: "f1", invoiceNumber: "0007", invoiceStatus: "PartiallyPaid" }),
          payments: [{ id: "p1", amount: 5000, method: "Transfer", createdAt: "2026-12-23T15:00:00Z" }], ...change,
        });
      const settled = (change: Partial<OrderDetailDto> = {}) =>
        paidInitial({ status: "Installed", paymentSummary: summary({ paid: 13420, balance: 0, initialAmount: 5000, invoiceId: "f1", invoiceNumber: "0007", invoiceStatus: "Paid" }), ...change });

      it("EQU-06: shows the payment summary with total, paid and balance", async () => {
        api.getOrder.mockResolvedValue(paidInitial());
        render(<OrderDetail id="o1" />);

        expect(await screen.findByTestId("detalle-resumen-total")).toHaveTextContent("RD$13,420");
        expect(screen.getByTestId("detalle-resumen-pagado")).toHaveTextContent("RD$5,000");
        expect(screen.getByTestId("detalle-resumen-saldo")).toHaveTextContent("RD$8,420");
      });

      it("EQU-06: the initial payment form shows only on an approved order without initial payment", async () => {
        api.getOrder.mockResolvedValue(approvedPurchase());
        const { unmount } = render(<OrderDetail id="o1" />);
        expect(await screen.findByTestId("detalle-pago-inicial-monto")).toBeInTheDocument();
        expect(screen.getByTestId("detalle-pago-inicial-metodo")).toBeInTheDocument();
        unmount();

        for (const order of [equipment(), paidInitial(), settled()]) {
          api.getOrder.mockResolvedValue(order);
          const view = render(<OrderDetail id="o1" />);
          await screen.findByTestId("detalle-numero");
          expect(screen.queryByTestId("detalle-pago-inicial-monto")).not.toBeInTheDocument();
          view.unmount();
        }
      });

      it("EQU-06: the initial amount must be above zero and not above the total, and nothing is sent otherwise", async () => {
        api.getOrder.mockResolvedValue(approvedPurchase());
        render(<OrderDetail id="o1" />);
        const amount = await screen.findByTestId("detalle-pago-inicial-monto");

        await userEvent.click(screen.getByTestId("detalle-pago-inicial-registrar"));
        expect(await screen.findByTestId("detalle-pago-inicial-monto-error")).toHaveTextContent("mayor que cero");

        await userEvent.type(amount, "0");
        await userEvent.click(screen.getByTestId("detalle-pago-inicial-registrar"));
        expect(screen.getByTestId("detalle-pago-inicial-monto-error")).toHaveTextContent("mayor que cero");

        await userEvent.clear(amount);
        await userEvent.type(amount, "13421");
        await userEvent.click(screen.getByTestId("detalle-pago-inicial-registrar"));
        expect(screen.getByTestId("detalle-pago-inicial-monto-error")).toHaveTextContent("no puede pasar del total (RD$13,420)");
        expect(api.registerInitialPayment).not.toHaveBeenCalled();
      });

      it("EQU-07: registers RD$5,000 by transfer and then shows the balance, the invoice and the next steps", async () => {
        api.getOrder.mockResolvedValue(approvedPurchase());
        api.registerInitialPayment.mockResolvedValue(paidInitial());
        render(<OrderDetail id="o1" />);

        await userEvent.type(await screen.findByTestId("detalle-pago-inicial-monto"), "5000");
        await userEvent.selectOptions(screen.getByTestId("detalle-pago-inicial-metodo"), "Transfer");
        await userEvent.click(screen.getByTestId("detalle-pago-inicial-registrar"));

        expect(api.registerInitialPayment).toHaveBeenCalledWith("o1", 5000, "Transfer");
        expect(await screen.findByTestId("detalle-resumen-saldo")).toHaveTextContent("RD$8,420");
        expect(screen.queryByTestId("detalle-pago-inicial-monto")).not.toBeInTheDocument();
        expect(screen.getByTestId("detalle-factura-enlace")).toHaveAttribute("href", "/panel/facturas/f1");
        expect(screen.getByTestId("detalle-factura-enlace")).toHaveTextContent("0007");
        expect(screen.getByTestId("detalle-en-camino")).toBeEnabled();
      });

      it("EQU-06: cash is the default method", async () => {
        api.getOrder.mockResolvedValue(approvedPurchase());
        api.registerInitialPayment.mockResolvedValue(paidInitial());
        render(<OrderDetail id="o1" />);

        await userEvent.type(await screen.findByTestId("detalle-pago-inicial-monto"), "5000");
        await userEvent.click(screen.getByTestId("detalle-pago-inicial-registrar"));

        expect(api.registerInitialPayment).toHaveBeenCalledWith("o1", 5000, "Cash");
      });

      it("shows the server error of the initial payment, on the amount when it is the amount", async () => {
        api.getOrder.mockResolvedValue(approvedPurchase());
        api.registerInitialPayment.mockRejectedValueOnce(new ApiError("PAGO_INVALIDO", "Revisa el pago inicial.", undefined, { fields: ["amount"] }));
        render(<OrderDetail id="o1" />);

        await userEvent.type(await screen.findByTestId("detalle-pago-inicial-monto"), "5000");
        await userEvent.click(screen.getByTestId("detalle-pago-inicial-registrar"));
        expect(await screen.findByTestId("detalle-pago-inicial-monto-error")).toHaveTextContent("Revisa el pago inicial.");

        api.registerInitialPayment.mockRejectedValueOnce(new ApiError("ESTADO_INVALIDO", "Esta orden ya tiene su pago inicial."));
        await userEvent.click(screen.getByTestId("detalle-pago-inicial-registrar"));
        expect(await screen.findByTestId("detalle-error")).toHaveTextContent("ya tiene su pago inicial");
      });

      it("EQU-06: «Marcar en camino» is disabled with its reason until the initial payment exists", async () => {
        api.getOrder.mockResolvedValue(approvedPurchase());
        render(<OrderDetail id="o1" />);

        expect(await screen.findByTestId("detalle-en-camino")).toBeDisabled();
        expect(screen.getByTestId("detalle-en-camino-motivo")).toHaveTextContent("Podrás marcarla en camino cuando registres el pago inicial.");
        expect(screen.queryByTestId("detalle-instalada")).not.toBeInTheDocument();
      });

      it("marks the order on the way, then installed, with the server answer", async () => {
        api.getOrder.mockResolvedValue(paidInitial());
        api.changeOrderStatus.mockResolvedValueOnce(paidInitial({ status: "EnRoute" })).mockResolvedValueOnce(paidInitial({ status: "Installed" }));
        render(<OrderDetail id="o1" />);

        await userEvent.click(await screen.findByTestId("detalle-en-camino"));
        expect(api.changeOrderStatus).toHaveBeenLastCalledWith("o1", "EnRoute");
        expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("En camino");
        expect(screen.queryByTestId("detalle-en-camino")).not.toBeInTheDocument();

        await userEvent.click(screen.getByTestId("detalle-instalada"));
        expect(api.changeOrderStatus).toHaveBeenLastCalledWith("o1", "Installed");
        expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("Instalada");
        expect(screen.queryByTestId("detalle-instalada")).not.toBeInTheDocument();
      });

      it("shows the server rejection of «en camino»", async () => {
        api.getOrder.mockResolvedValue(paidInitial());
        api.changeOrderStatus.mockRejectedValue(new ApiError("PAGO_INICIAL_REQUERIDO", "Registra el pago inicial antes de marcarla en camino."));
        render(<OrderDetail id="o1" />);

        await userEvent.click(await screen.findByTestId("detalle-en-camino"));
        expect(await screen.findByTestId("detalle-error")).toHaveTextContent("Registra el pago inicial");
      });

      it("EQU-07: registers the rest up to the balance and nothing above it", async () => {
        api.getOrder.mockResolvedValue(paidInitial({ status: "Installed" }));
        api.registerPayment.mockResolvedValue(settled());
        render(<OrderDetail id="o1" />);

        const amount = await screen.findByTestId("detalle-resto-monto");
        expect(amount).toHaveAttribute("placeholder", "8420");
        await userEvent.type(amount, "8421");
        await userEvent.click(screen.getByTestId("detalle-resto-registrar"));
        expect(screen.getByTestId("detalle-resto-monto-error")).toHaveTextContent("no puede pasar del saldo (RD$8,420)");
        expect(api.registerPayment).not.toHaveBeenCalled();

        await userEvent.clear(amount);
        await userEvent.click(screen.getByTestId("detalle-resto-registrar"));
        expect(api.registerPayment).toHaveBeenCalledWith("o1", 8420, "Cash");
        expect(await screen.findByTestId("detalle-resumen-saldo")).toHaveTextContent("RD$0");
        expect(screen.queryByTestId("detalle-resto-monto")).not.toBeInTheDocument();
        expect(screen.getByTestId("detalle-factura-estado")).toHaveTextContent("Pagada");
      });

      it("EQU-07: «Cerrar orden» is disabled with the balance as the reason while money is owed", async () => {
        api.getOrder.mockResolvedValue(paidInitial({ status: "Installed" }));
        render(<OrderDetail id="o1" />);

        expect(await screen.findByTestId("detalle-cerrar-orden")).toBeDisabled();
        expect(screen.getByTestId("detalle-cerrar-motivo")).toHaveTextContent("Cobra el saldo de RD$8,420 antes de cerrar la orden.");
      });

      it("«Cerrar orden» is disabled until it is installed, even with no balance", async () => {
        api.getOrder.mockResolvedValue(paidInitial({ status: "EnRoute", paymentSummary: summary({ paid: 13420, balance: 0, initialAmount: 13420, invoiceId: "f1", invoiceNumber: "0007", invoiceStatus: "Paid" }) }));
        render(<OrderDetail id="o1" />);

        expect(await screen.findByTestId("detalle-cerrar-orden")).toBeDisabled();
        expect(screen.getByTestId("detalle-cerrar-motivo")).toHaveTextContent("Primero márcala como instalada.");
      });

      it("EQU-07: installed with no balance closes the order", async () => {
        api.getOrder.mockResolvedValue(settled());
        api.closeOrder.mockResolvedValue(settled({ status: "Closed" }));
        render(<OrderDetail id="o1" />);

        const close = await screen.findByTestId("detalle-cerrar-orden");
        expect(close).toBeEnabled();
        expect(screen.queryByTestId("detalle-cerrar-motivo")).not.toBeInTheDocument();
        await userEvent.click(close);

        expect(api.closeOrder).toHaveBeenCalledWith("o1");
        expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("Cerrada");
        expect(screen.queryByTestId("detalle-cerrar-orden")).not.toBeInTheDocument();
      });

      it("shows the pending balance error when the server refuses to close", async () => {
        api.getOrder.mockResolvedValue(settled());
        api.closeOrder.mockRejectedValue(new ApiError("SALDO_PENDIENTE", "Todavía hay un saldo de RD$1.00: cóbralo antes de cerrar la orden.", undefined, { balance: 1 }));
        render(<OrderDetail id="o1" />);

        await userEvent.click(await screen.findByTestId("detalle-cerrar-orden"));
        expect(await screen.findByTestId("detalle-error")).toHaveTextContent("Todavía hay un saldo");
      });

      it("keeps the old rules out of a repair: no summary, no initial payment, no new buttons", async () => {
        api.getOrder.mockResolvedValue(approved());
        render(<OrderDetail id="o1" />);

        await screen.findByTestId("detalle-numero");
        for (const id of ["detalle-resumen-saldo", "detalle-pago-inicial-monto", "detalle-en-camino", "detalle-instalada", "detalle-resto-monto", "detalle-cerrar-orden", "detalle-factura-enlace"])
          expect(screen.queryByTestId(id)).not.toBeInTheDocument();
        expect(screen.getByTestId("detalle-pago-monto")).toBeInTheDocument();
      });

      it("shows the new statuses in the badge", async () => {
        api.getOrder.mockResolvedValue(paidInitial({ status: "EnRoute" }));
        render(<OrderDetail id="o1" />);
        expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("En camino");
        expect(screen.getByTestId("detalle-instalada")).toBeEnabled();
        expect(screen.queryByTestId("detalle-aprobar")).not.toBeInTheDocument();
      });
    });
  });
});

// 025: detalle de una orden de tienda para el vendedor.
describe("OrderDetail — electronics order (025)", () => {
  const store = (change: Partial<OrderDetailDto> = {}): OrderDetailDto => ({
    ...detail({
      service: "Compra de electrónicos", brand: "", model: null, symptoms: [], propertyType: "House", address: "", city: "", reference: null, latitude: 0, longitude: 0,
      distanceKm: null, baseFee: null, distanceFee: null, total: 64000, appointment: null, customer: { name: "Luis Gómez", phone: "8095550111", email: "luis@correo.com" },
    }),
    id: "s1", number: "0007", type: "Store", status: "Pending",
    lines: [{ name: "Laptop Lenovo", quantity: 2, unitPrice: 32000, subtotal: 64000 }],
    pickup: { pointId: "p1", pointName: "Punto Centro", pointAddress: "Calle 1", date: "2026-12-24", start: "10:00", end: "11:00", releaseAt: "2026-12-26T14:00:00Z" },
    ...change,
  });
  const hoursOf = (pointId: string) => ({ pointId, days: [{ date: "2026-12-26", slots: [{ start: "09:00", end: "10:00" }, { start: "11:00", end: "12:00" }] }] });

  it("shows the pickup, the lines, the payment and the customer, and nothing about appointment, address, distance or initial payment", async () => {
    api.getOrder.mockResolvedValue(store());
    render(<OrderDetail id="s1" />);

    expect(await screen.findByTestId("detalle-titulo")).toHaveTextContent("Compra de electrónicos para Luis Gómez");
    expect(screen.getByTestId("detalle-estado")).toHaveTextContent("Pendiente");
    expect(screen.getByTestId("detalle-recogida-punto")).toHaveTextContent("Punto Centro");
    expect(screen.getByTestId("detalle-recogida-direccion")).toHaveTextContent("Calle 1");
    expect(screen.getByTestId("detalle-recogida-hora")).toHaveTextContent("Jueves 24, 10:00 a. m. a 11:00 a. m.");
    expect(screen.getByTestId("detalle-recogida-liberacion")).toHaveTextContent("Sábado 26, 10:00 a. m.");
    expect(screen.getByTestId("detalle-linea-0")).toHaveTextContent("Laptop Lenovo 2 × RD$32,000");
    expect(screen.getByTestId("detalle-cobro-total")).toHaveTextContent("RD$64,000");
    expect(screen.getByTestId("detalle-pago-metodo")).toHaveTextContent("Efectivo, al recoger");
    expect(screen.getByTestId("detalle-cliente-celular")).toHaveTextContent("8095550111");
    for (const gone of ["detalle-cita", "detalle-sin-cita", "detalle-cliente-direccion", "detalle-mapa", "detalle-cobro-distancia", "detalle-pago-inicial", "detalle-evaluar", "detalle-pago-registrar"])
      expect(screen.queryByTestId(gone)).not.toBeInTheDocument();
  });

  it("TIE-07: the salesperson changes the pickup hour with the hours of the point", async () => {
    api.getOrder.mockResolvedValue(store());
    api.getPickupPoints.mockResolvedValue([{ id: "p1", name: "Punto Centro", address: "Calle 1", hourlyCapacity: 2, isActive: true }]);
    api.getPickupHours.mockImplementation(async (id: string) => hoursOf(id));
    api.changeStorePickup.mockResolvedValue(
      store({ pickup: { pointId: "p1", pointName: "Punto Centro", pointAddress: "Calle 1", date: "2026-12-26", start: "11:00", end: "12:00", releaseAt: "2026-12-28T15:00:00Z" } }),
    );
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-recogida-cambiar"));
    await userEvent.click(await screen.findByTestId("detalle-recogida-dia-2026-12-26"));
    expect(screen.getByTestId("detalle-recogida-guardar")).toBeDisabled();
    await userEvent.click(screen.getByTestId("detalle-recogida-hora-11:00"));
    await userEvent.click(screen.getByTestId("detalle-recogida-guardar"));

    expect(api.changeStorePickup).toHaveBeenCalledWith("s1", "p1", "2026-12-26", "11:00");
    expect(await screen.findByTestId("detalle-recogida-hora")).toHaveTextContent("Sábado 26, 11:00 a. m. a 12:00 p. m.");
    expect(screen.getByTestId("detalle-recogida-liberacion")).toHaveTextContent("Lunes 28, 11:00 a. m.");
    expect(screen.queryByTestId("detalle-recogida-guardar")).not.toBeInTheDocument();
  });

  it("when the new hour was just taken it shows the message and asks for the hours again", async () => {
    api.getOrder.mockResolvedValue(store());
    api.getPickupPoints.mockResolvedValue([{ id: "p1", name: "Punto Centro", address: "Calle 1", hourlyCapacity: 1, isActive: true }]);
    api.getPickupHours.mockImplementation(async (id: string) => hoursOf(id));
    api.changeStorePickup.mockRejectedValue(new ApiError("HORA_NO_DISPONIBLE", "Esa hora ya no está disponible."));
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-recogida-cambiar"));
    await userEvent.click(await screen.findByTestId("detalle-recogida-hora-09:00"));
    const before = api.getPickupHours.mock.calls.length;
    await userEvent.click(screen.getByTestId("detalle-recogida-guardar"));

    expect(await screen.findByTestId("detalle-recogida-error")).toHaveTextContent("Esa hora ya no está disponible.");
    await waitFor(() => expect(api.getPickupHours.mock.calls.length).toBeGreaterThan(before));
  });

  it("TIE-07: cancelling asks for confirmation, sends the optional reason and shows the order as cancelled without more actions", async () => {
    api.getOrder.mockResolvedValue(store());
    api.cancelStoreOrder.mockResolvedValue(store({ status: "Cancelled" }));
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-cancelar"));
    await userEvent.type(screen.getByTestId("detalle-cancelar-motivo"), "No contesta");
    await userEvent.click(screen.getByTestId("detalle-cancelar-confirmar"));

    expect(api.cancelStoreOrder).toHaveBeenCalledWith("s1", "No contesta");
    expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("Cancelada");
    expect(screen.queryByTestId("detalle-cancelar")).not.toBeInTheDocument();
    expect(screen.queryByTestId("detalle-recogida-cambiar")).not.toBeInTheDocument();
  });

  it("cancelling without a reason sends none, and keeping the order does not call the API", async () => {
    api.getOrder.mockResolvedValue(store());
    api.cancelStoreOrder.mockResolvedValue(store({ status: "Cancelled" }));
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-cancelar"));
    await userEvent.click(screen.getByTestId("detalle-cancelar-volver"));
    expect(api.cancelStoreOrder).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId("detalle-cancelar"));
    await userEvent.click(screen.getByTestId("detalle-cancelar-confirmar"));
    expect(api.cancelStoreOrder).toHaveBeenCalledWith("s1", undefined);
  });

  it("a cancelled order offers neither cancel nor change of hour, nor the release deadline", async () => {
    api.getOrder.mockResolvedValue(store({ status: "Cancelled" }));
    render(<OrderDetail id="s1" />);

    await screen.findByTestId("detalle-recogida-punto");
    expect(screen.queryByTestId("detalle-cancelar")).not.toBeInTheDocument();
    expect(screen.queryByTestId("detalle-recogida-cambiar")).not.toBeInTheDocument();
    expect(screen.queryByTestId("detalle-recogida-liberacion")).not.toBeInTheDocument();
  });

  it("shows the error of the server when the cancellation fails", async () => {
    api.getOrder.mockResolvedValue(store());
    api.cancelStoreOrder.mockRejectedValue(new ApiError("ESTADO_INVALIDO", "La orden ya no se puede cancelar."));
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-cancelar"));
    await userEvent.click(screen.getByTestId("detalle-cancelar-confirmar"));

    expect(await screen.findByTestId("detalle-cancelar-error")).toHaveTextContent("La orden ya no se puede cancelar.");
  });
});

// 026: comprobante y entrega en el detalle del panel.
describe("OrderDetail — proof and delivery (026)", () => {
  const proofOf = (change: Partial<NonNullable<OrderDetailDto["proof"]>> = {}): NonNullable<OrderDetailDto["proof"]> => ({
    id: "pr1", status: "PendingReview", rejectionReason: null, uploadedAt: "2026-12-22T21:00:00Z", verifiedAt: null, verifiedBy: null,
    fileName: "pago.png", contentType: "image/png", size: 2048, ...change,
  });
  const store = (change: Partial<OrderDetailDto> = {}): OrderDetailDto => ({
    ...detail({
      service: "Compra de electrónicos", brand: "", model: null, symptoms: [], address: "", city: "", reference: null, latitude: 0, longitude: 0,
      distanceKm: null, baseFee: null, distanceFee: null, total: 64000, appointment: null, paymentMethod: "Transfer",
    }),
    id: "s1", number: "0007", type: "Store", status: "Pending",
    lines: [{ name: "Laptop Lenovo", quantity: 2, unitPrice: 32000, subtotal: 64000 }],
    pickup: { pointId: "p1", pointName: "Punto Centro", pointAddress: "Calle 1", date: "2026-12-24", start: "10:00", end: "11:00", releaseAt: "2026-12-26T14:00:00Z" },
    proof: proofOf(), ...change,
  });

  it("TIE-03: shows the proof data and opens the file in a new tab with the temporary URL", async () => {
    api.getOrder.mockResolvedValue(store());
    api.getProofFile.mockResolvedValue({ url: "https://files.example/pago", fileName: "pago.png", contentType: "image/png", expiresInSeconds: 300 });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<OrderDetail id="s1" />);

    expect(await screen.findByTestId("detalle-comprobante-estado")).toHaveTextContent("Por revisar");
    expect(screen.getByTestId("detalle-comprobante-archivo")).toHaveTextContent("pago.png");
    await userEvent.click(screen.getByTestId("detalle-comprobante-ver"));

    expect(api.getProofFile).toHaveBeenCalledWith("pr1");
    await waitFor(() => expect(open).toHaveBeenCalledWith("https://files.example/pago", "_blank", "noopener,noreferrer"));
    open.mockRestore();
  });

  it("TIE-03: approving sends approve and shows the updated order", async () => {
    api.getOrder.mockResolvedValue(store());
    api.verifyProof.mockResolvedValue(store({ proof: proofOf({ status: "Approved", verifiedBy: "Vendedor", verifiedAt: "2026-12-22T22:00:00Z" }) }));
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-comprobante-aprobar"));

    expect(api.verifyProof).toHaveBeenCalledWith("pr1", true);
    expect(await screen.findByTestId("detalle-comprobante-estado")).toHaveTextContent("Aprobado");
    expect(screen.queryByTestId("detalle-comprobante-aprobar")).not.toBeInTheDocument();
  });

  it("TIE-03: rejecting needs a reason before asking the server and then shows it", async () => {
    api.getOrder.mockResolvedValue(store());
    api.verifyProof.mockResolvedValue(store({ proof: proofOf({ status: "Rejected", rejectionReason: "No se ve el monto." }) }));
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-comprobante-rechazar"));
    await userEvent.click(screen.getByTestId("detalle-comprobante-rechazo-confirmar"));
    expect(screen.getByTestId("detalle-comprobante-motivo")).toHaveAccessibleDescription("Escribe el motivo del rechazo.");
    expect(api.verifyProof).not.toHaveBeenCalled();

    await userEvent.type(screen.getByTestId("detalle-comprobante-motivo"), " No se ve el monto. ");
    await userEvent.click(screen.getByTestId("detalle-comprobante-rechazo-confirmar"));

    expect(api.verifyProof).toHaveBeenCalledWith("pr1", false, "No se ve el monto.");
    expect(await screen.findByTestId("detalle-comprobante-estado")).toHaveTextContent("Rechazado");
    expect(screen.getByTestId("detalle-comprobante-rechazo")).toHaveTextContent("No se ve el monto.");
  });

  it("shows the error of the server when verifying fails", async () => {
    api.getOrder.mockResolvedValue(store());
    api.verifyProof.mockRejectedValue(new ApiError("ESTADO_INVALIDO", "El comprobante ya se verificó."));
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-comprobante-aprobar"));

    expect(await screen.findByTestId("detalle-comprobante-error")).toHaveTextContent("El comprobante ya se verificó.");
  });

  it("without proof yet it says the customer has not uploaded one", async () => {
    api.getOrder.mockResolvedValue(store({ proof: null }));
    render(<OrderDetail id="s1" />);

    expect(await screen.findByTestId("detalle-comprobante-vacio")).toHaveTextContent("El cliente todavía no subió el comprobante.");
  });

  it("a cash order has no proof card", async () => {
    api.getOrder.mockResolvedValue(store({ paymentMethod: "Cash", proof: null }));
    render(<OrderDetail id="s1" />);

    await screen.findByTestId("detalle-titulo");
    expect(screen.queryByTestId("detalle-comprobante")).not.toBeInTheDocument();
  });

  it("TIE-04: a transfer order cannot be delivered until the proof is approved, and says why", async () => {
    api.getOrder.mockResolvedValue(store());
    render(<OrderDetail id="s1" />);

    expect(await screen.findByTestId("detalle-entregar")).toBeDisabled();
    expect(screen.getByTestId("detalle-entregar-motivo")).toHaveTextContent("Verifica el comprobante de la transferencia");
  });

  it("TIE-04: with the proof approved it delivers and shows Entregada", async () => {
    api.getOrder.mockResolvedValue(store({ proof: proofOf({ status: "Approved" }) }));
    api.deliverOrder.mockResolvedValue(store({ status: "Closed", proof: proofOf({ status: "Approved" }) }));
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-entregar"));

    expect(api.deliverOrder).toHaveBeenCalledWith("s1", undefined);
    expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("Entregada");
    expect(screen.queryByTestId("detalle-entregar")).not.toBeInTheDocument();
    expect(screen.queryByTestId("detalle-cancelar")).not.toBeInTheDocument();
  });

  it("TIE-04: a cash order asks to confirm the cash received before delivering", async () => {
    api.getOrder.mockResolvedValue(store({ paymentMethod: "Cash", proof: null }));
    api.deliverOrder.mockResolvedValue(store({ paymentMethod: "Cash", proof: null, status: "Closed" }));
    render(<OrderDetail id="s1" />);

    expect(await screen.findByTestId("detalle-efectivo")).toHaveTextContent("Recibí RD$64,000 en efectivo");
    expect(screen.getByTestId("detalle-entregar")).toBeDisabled();
    expect(screen.getByTestId("detalle-entregar-motivo")).toHaveTextContent("Confirma que recibiste el efectivo");

    await userEvent.click(screen.getByTestId("detalle-efectivo-confirmar"));
    await userEvent.click(screen.getByTestId("detalle-entregar"));

    expect(api.deliverOrder).toHaveBeenCalledWith("s1", true);
    expect(await screen.findByTestId("detalle-estado")).toHaveTextContent("Entregada");
  });

  it("shows the error of the server when delivering fails (PAGO_REQUERIDO)", async () => {
    api.getOrder.mockResolvedValue(store({ paymentMethod: "Cash", proof: null }));
    api.deliverOrder.mockRejectedValue(new ApiError("PAGO_REQUERIDO", "Falta registrar el pago."));
    render(<OrderDetail id="s1" />);

    await userEvent.click(await screen.findByTestId("detalle-efectivo-confirmar"));
    await userEvent.click(screen.getByTestId("detalle-entregar"));

    expect(await screen.findByTestId("detalle-entregar-error")).toHaveTextContent("Falta registrar el pago.");
  });

  it("an equipment order paid by transfer shows the proof to view and verify, and no delivery", async () => {
    api.getOrder.mockResolvedValue(detail({ type: "Equipment", paymentMethod: "Transfer", appointment: null, proof: proofOf() }));
    render(<OrderDetail id="o1" />);

    expect(await screen.findByTestId("detalle-comprobante-aprobar")).toBeInTheDocument();
    expect(screen.queryByTestId("detalle-entregar")).not.toBeInTheDocument();
  });
});

describe("OrderDetail: aviso por WhatsApp (028.6, AVI-08)", () => {
  const renderAs = (role: Role, order: OrderDetailDto) => {
    api.getOrder.mockResolvedValue(order);
    const user = { id: "u1", name: "Equipo", email: "equipo@example.com", role, isActive: true };
    return render(
      <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
        <OrderDetail id="o1" />
      </SessionContext.Provider>,
    );
  };

  beforeEach(() => {
    api.getOrderNotice.mockResolvedValue({ status: "Sent", attempts: 1, lastAttemptAt: "2026-12-26T14:42:00Z", sentAt: "2026-12-26T14:42:00Z" });
  });

  it("the administrator sees the notice card under the origin card of a chatbot order", async () => {
    renderAs("Administrator", detail({ channel: "Chatbot" }));

    expect(await screen.findByTestId("aviso-estado")).toHaveTextContent("Enviado");
    expect(api.getOrderNotice).toHaveBeenCalledWith("o1");
    const origin = screen.getByTestId("detalle-origen");
    const card = screen.getByTestId("aviso-tarjeta");
    expect(origin.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each(["Technician", "Salesperson"] as const)("the %s neither sees the card nor asks for the notice", async (role) => {
    renderAs(role, detail({ channel: "Chatbot" }));

    expect(await screen.findByTestId("detalle-origen")).toBeInTheDocument();
    expect(screen.queryByTestId("aviso-tarjeta")).not.toBeInTheDocument();
    expect(api.getOrderNotice).not.toHaveBeenCalled();
  });

  it("a web order shows no card and the notice is not asked, not even for the administrator", async () => {
    renderAs("Administrator", detail({ channel: "Web" }));

    expect(await screen.findByTestId("orden-canal")).toHaveTextContent("Web");
    expect(screen.queryByTestId("aviso-tarjeta")).not.toBeInTheDocument();
    expect(api.getOrderNotice).not.toHaveBeenCalled();
  });

  it("an order without channel in the answer is taken as web: no card, no request", async () => {
    renderAs("Administrator", detail());

    expect(await screen.findByTestId("orden-canal")).toHaveTextContent("Web");
    expect(api.getOrderNotice).not.toHaveBeenCalled();
  });

  it("a chatbot order without notice (404) shows the detail with no card and no error", async () => {
    api.getOrderNotice.mockRejectedValue(new ApiError("AVISO_NO_ENCONTRADO", "No hay aviso."));
    renderAs("Administrator", detail({ channel: "Chatbot" }));

    expect(await screen.findByTestId("detalle-origen")).toBeInTheDocument();
    await waitFor(() => expect(api.getOrderNotice).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId("aviso-cargando")).not.toBeInTheDocument());
    expect(screen.queryByTestId("aviso-tarjeta")).not.toBeInTheDocument();
    expect(screen.queryByTestId("aviso-error")).not.toBeInTheDocument();
    expect(screen.queryByTestId("detalle-error")).not.toBeInTheDocument();
  });

  it("a failure loading the notice does not break the order: the detail stays and the card offers «Reintentar»", async () => {
    api.getOrderNotice.mockRejectedValue(new ApiError("ERROR_DESCONOCIDO", "Falló."));
    renderAs("Administrator", detail({ channel: "Chatbot" }));

    expect(await screen.findByTestId("aviso-error")).toHaveTextContent("No se pudo cargar el estado del aviso.");
    expect(screen.getByTestId("detalle-numero")).toHaveTextContent("Orden 0001");
    expect(screen.queryByTestId("detalle-error")).not.toBeInTheDocument();
  });
});
