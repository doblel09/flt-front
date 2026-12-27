import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { InvoiceDto } from "@/lib/api/types";
import { InvoiceDetail } from "./InvoiceDetail";

const api = vi.hoisted(() => ({
  getInvoice: vi.fn(), issueInvoice: vi.fn(), registerInvoicePayment: vi.fn(), voidInvoice: vi.fn(), sendInvoice: vi.fn(), downloadInvoicePdf: vi.fn(),
  updateInvoice: vi.fn(), getWarranties: vi.fn(),
}));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const invoice = (change: Partial<InvoiceDto> = {}): InvoiceDto => ({
  id: "f1", number: "0001", type: "Repair", status: "Issued", orderId: "o1", orderNumber: "0001",
  customerName: "Ana Pérez", customerEmail: "ana@correo.com", customerPhone: "809 555 0100",
  lines: [
    { id: "l1", productId: null, description: "Mano de obra", quantity: 1, unitPrice: 3000, total: 3000 },
    { id: "l2", productId: null, description: "Fuente de poder", quantity: 1, unitPrice: 2000, total: 2000 },
  ],
  subtotal: 5000, travelFee: 0, discount: 0, evaluationDiscount: 1420, total: 3580, paid: 0, balance: 3580,
  warranty: { included: true, title: "Garantía de reparación", text: "90 días.", isConfigured: true },
  payments: [], voidReason: null, createdAt: "2026-12-23T15:00:00Z", issuedAt: "2026-12-23T15:00:00Z", voidedAt: null, ...change,
});

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  api.getWarranties.mockResolvedValue([]);
});

describe("InvoiceDetail", () => {
  it("shows lines, totals, evaluation discount, warranty and the WhatsApp link", async () => {
    api.getInvoice.mockResolvedValue(invoice());
    render(<InvoiceDetail id="f1" />);

    expect(await screen.findByTestId("factura-numero")).toHaveTextContent("Factura 0001");
    expect(screen.getByTestId("factura-estado")).toHaveTextContent("Emitida");
    expect(screen.getByTestId("factura-linea-l1")).toHaveTextContent("Mano de obra");
    expect(screen.getByTestId("factura-linea-l1")).toHaveTextContent("RD$3,000");
    expect(screen.getByTestId("factura-subtotal")).toHaveTextContent("RD$5,000");
    expect(screen.getByTestId("factura-descuento-evaluacion")).toHaveTextContent("−RD$1,420");
    expect(screen.getByTestId("factura-total")).toHaveTextContent("RD$3,580");
    expect(screen.getByTestId("factura-saldo")).toHaveTextContent("RD$3,580");
    expect(screen.getByTestId("factura-garantia")).toHaveTextContent("Garantía de reparación");
    const href = screen.getByTestId("factura-whatsapp").getAttribute("href")!;
    expect(href).toContain("https://wa.me/18095550100?text=");
    expect(decodeURIComponent(href)).toContain("0001");
    expect(decodeURIComponent(href)).toContain("RD$3,580");
  });

  it("FAC-06: registers a payment and shows the new balance", async () => {
    api.getInvoice.mockResolvedValue(invoice());
    api.registerInvoicePayment.mockResolvedValue(
      invoice({ status: "PartiallyPaid", paid: 2000, balance: 1580, payments: [{ id: "p1", amount: 2000, method: "Cash", createdAt: "2026-12-23T16:00:00Z" }] }),
    );
    render(<InvoiceDetail id="f1" />);

    await userEvent.type(await screen.findByTestId("factura-pago-monto"), "2000");
    await userEvent.click(screen.getByTestId("factura-pago-registrar"));

    expect(api.registerInvoicePayment).toHaveBeenCalledWith("f1", 2000, "Cash");
    expect(await screen.findByTestId("factura-estado")).toHaveTextContent("Pago parcial");
    expect(screen.getByTestId("factura-saldo")).toHaveTextContent("RD$1,580");
    expect(screen.getByTestId("factura-pago-p1")).toHaveTextContent("RD$2,000");
  });

  it("shows the server error when the payment is rejected", async () => {
    api.getInvoice.mockResolvedValue(invoice());
    api.registerInvoicePayment.mockRejectedValue(new ApiError("PAGO_INVALIDO", "El pago no puede ser mayor que el saldo."));
    render(<InvoiceDetail id="f1" />);

    await userEvent.type(await screen.findByTestId("factura-pago-monto"), "9999");
    await userEvent.click(screen.getByTestId("factura-pago-registrar"));
    expect(await screen.findByTestId("factura-error")).toHaveTextContent("mayor que el saldo");
  });

  it("FAC-07: voiding needs a reason", async () => {
    api.getInvoice.mockResolvedValue(invoice());
    api.voidInvoice.mockResolvedValue(invoice({ status: "Voided", voidReason: "Error de cliente", voidedAt: "2026-12-23T17:00:00Z" }));
    render(<InvoiceDetail id="f1" />);

    await userEvent.click(await screen.findByTestId("factura-anular"));
    await userEvent.click(screen.getByTestId("factura-anular-confirmar"));
    expect(await screen.findByTestId("factura-anular-motivo-error")).toHaveTextContent("Escribe el motivo");
    expect(api.voidInvoice).not.toHaveBeenCalled();

    await userEvent.type(screen.getByTestId("factura-anular-motivo"), "Error de cliente");
    await userEvent.click(screen.getByTestId("factura-anular-confirmar"));
    expect(api.voidInvoice).toHaveBeenCalledWith("f1", "Error de cliente");
    expect(await screen.findByTestId("factura-estado")).toHaveTextContent("Anulada");
    expect(screen.getByTestId("factura-motivo-anulacion")).toHaveTextContent("Error de cliente");
    expect(screen.queryByTestId("factura-anular")).not.toBeInTheDocument();
  });

  it("FAC-09: sends by email and hides the button without an email", async () => {
    api.getInvoice.mockResolvedValue(invoice());
    api.sendInvoice.mockResolvedValue(invoice());
    render(<InvoiceDetail id="f1" />);

    await userEvent.click(await screen.findByTestId("factura-enviar"));
    expect(api.sendInvoice).toHaveBeenCalledWith("f1");
    expect(await screen.findByTestId("factura-enviada")).toHaveTextContent("Factura enviada");
  });

  it("hides email and WhatsApp when the customer has no email or phone", async () => {
    api.getInvoice.mockResolvedValue(invoice({ customerEmail: null, customerPhone: null }));
    render(<InvoiceDetail id="f1" />);
    await screen.findByTestId("factura-numero");
    expect(screen.queryByTestId("factura-enviar")).not.toBeInTheDocument();
    expect(screen.queryByTestId("factura-whatsapp")).not.toBeInTheDocument();
  });

  it("downloads the PDF", async () => {
    api.getInvoice.mockResolvedValue(invoice());
    api.downloadInvoicePdf.mockResolvedValue(new Blob(["%PDF-1.4"], { type: "application/pdf" }));
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    render(<InvoiceDetail id="f1" />);

    await userEvent.click(await screen.findByTestId("factura-pdf"));
    expect(api.downloadInvoicePdf).toHaveBeenCalledWith("f1");
  });

  it("a draft has no number, offers issue and edit, and no payment", async () => {
    api.getInvoice.mockResolvedValue(invoice({ number: null, status: "Draft", warranty: { included: false, title: "Garantía de reparación", text: null, isConfigured: false } }));
    api.issueInvoice.mockResolvedValue(invoice());
    render(<InvoiceDetail id="f1" />);

    expect(await screen.findByTestId("factura-numero")).toHaveTextContent("Borrador, sin número");
    expect(screen.queryByTestId("factura-pago-monto")).not.toBeInTheDocument();
    expect(screen.queryByTestId("factura-pdf")).not.toBeInTheDocument();
    expect(screen.getByTestId("factura-editar")).toBeInTheDocument();

    await userEvent.click(screen.getByTestId("factura-emitir"));
    expect(api.issueInvoice).toHaveBeenCalledWith("f1");
    expect(await screen.findByTestId("factura-numero")).toHaveTextContent("Factura 0001");
  });

  it("shows the load error and retries", async () => {
    api.getInvoice.mockRejectedValueOnce(new ApiError("X", "No se encontró.")).mockResolvedValueOnce(invoice());
    render(<InvoiceDetail id="f1" />);
    expect(await screen.findByTestId("factura-error-carga")).toHaveTextContent("No se encontró.");
    await userEvent.click(screen.getByTestId("factura-reintentar"));
    expect(await screen.findByTestId("factura-numero")).toBeInTheDocument();
  });
});
