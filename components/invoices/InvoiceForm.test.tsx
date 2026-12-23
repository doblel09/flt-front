import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InvoiceDto, WarrantyDto } from "@/lib/api/types";
import { InvoiceForm } from "./InvoiceForm";

const api = vi.hoisted(() => ({
  getWarranties: vi.fn(), getOrders: vi.fn(), createInvoice: vi.fn(), updateInvoice: vi.fn(), issueInvoice: vi.fn(), registerInvoicePayment: vi.fn(),
}));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push }) }));

const warranty = (type: WarrantyDto["type"], configured: boolean): WarrantyDto => ({
  type, title: "Garantía", days: configured ? 90 : null, usedDays: null, coverage: configured ? "Mano de obra" : null, exclusions: null, isConfigured: configured,
});

const created = (change: Partial<InvoiceDto> = {}): InvoiceDto => ({
  id: "f9", number: null, type: "Repair", status: "Draft", orderId: null, orderNumber: null, customerName: "Ana", customerEmail: null, customerPhone: null,
  lines: [], subtotal: 5000, travelFee: 0, discount: 0, evaluationDiscount: 0, total: 5000, paid: 0, balance: 5000,
  warranty: { included: true, title: "Garantía", text: null, isConfigured: true }, payments: [], voidReason: null,
  createdAt: "2026-12-23T15:00:00Z", issuedAt: null, voidedAt: null, ...change,
});

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  nav.push.mockReset();
  api.getWarranties.mockResolvedValue([warranty("Repair", true), warranty("NewEquipment", false), warranty("Electronics", true)]);
  api.getOrders.mockResolvedValue([{ id: "o1", number: "0001", customer: "Ana Pérez", type: "Repair", status: "Evaluated", total: 1420, appointmentStart: null, appointmentStatus: null }]);
});

async function fillLines(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByTestId("crear-linea-descripcion-0"), "Mano de obra");
  await user.clear(screen.getByTestId("crear-linea-cantidad-0"));
  await user.type(screen.getByTestId("crear-linea-cantidad-0"), "1");
  await user.type(screen.getByTestId("crear-linea-precio-0"), "3000");
  await user.click(screen.getByTestId("crear-agregar-linea"));
  await user.type(screen.getByTestId("crear-linea-descripcion-1"), "Fuente de poder");
  await user.clear(screen.getByTestId("crear-linea-cantidad-1"));
  await user.type(screen.getByTestId("crear-linea-cantidad-1"), "1");
  await user.type(screen.getByTestId("crear-linea-precio-1"), "2000");
}

describe("InvoiceForm", () => {
  it("has no catalog button and previews the subtotal of the blank lines", async () => {
    const user = userEvent.setup();
    render(<InvoiceForm />);
    await screen.findByTestId("crear-garantia");
    expect(screen.queryByText(/catálogo/i)).not.toBeInTheDocument();

    await user.click(screen.getByTestId("crear-origen-blanco"));
    await fillLines(user);
    expect(screen.getByTestId("crear-linea-total-0")).toHaveTextContent("RD$3,000");
    expect(screen.getByTestId("crear-subtotal")).toHaveTextContent("RD$5,000");
  });

  it("GAR-01: proposes the warranty of the type and says where to configure it when it is missing", async () => {
    const user = userEvent.setup();
    render(<InvoiceForm />);
    await screen.findByTestId("crear-garantia");

    await user.click(screen.getByTestId("crear-origen-blanco"));
    expect(screen.getByTestId("crear-garantia-incluir")).toBeChecked();
    expect(screen.getByText("Incluir garantía de reparación")).toBeInTheDocument();

    await user.click(screen.getByTestId("crear-tipo-NewEquipment"));
    expect(screen.getByTestId("crear-garantia-incluir")).not.toBeChecked();
    expect(screen.getByTestId("crear-garantia-incluir")).toBeDisabled();
    expect(screen.getByTestId("crear-garantia-sin-configurar")).toHaveTextContent("Configura la garantía en Ajustes");

    await user.click(screen.getByTestId("crear-tipo-Electronics"));
    expect(screen.getByTestId("crear-garantia-incluir")).toBeChecked();
    await user.click(screen.getByTestId("crear-garantia-incluir"));
    expect(screen.getByTestId("crear-garantia-incluir")).not.toBeChecked();
  });

  it("saves a blank draft and goes to its detail", async () => {
    const user = userEvent.setup();
    api.createInvoice.mockResolvedValue(created());
    render(<InvoiceForm />);
    await screen.findByTestId("crear-garantia");

    await user.click(screen.getByTestId("crear-origen-blanco"));
    await user.type(screen.getByTestId("crear-cliente"), "Ana");
    await user.type(screen.getByTestId("crear-celular"), "809 555 0100");
    await user.type(screen.getByTestId("crear-correo"), "ana@correo.com");
    await fillLines(user);
    await user.click(screen.getByTestId("crear-guardar"));

    expect(api.createInvoice).toHaveBeenCalledWith({
      type: "Repair", orderId: null, customerName: "Ana", customerEmail: "ana@correo.com", customerPhone: "809 555 0100",
      lines: [{ description: "Mano de obra", quantity: 1, unitPrice: 3000 }, { description: "Fuente de poder", quantity: 1, unitPrice: 2000 }],
      discount: null, travelFee: null, includeWarranty: true,
    });
    expect(nav.push).toHaveBeenCalledWith("/panel/facturas/f9");
    expect(api.issueInvoice).not.toHaveBeenCalled();
  });

  it("from an order: sends orderId, and issues and registers today's payment", async () => {
    const user = userEvent.setup();
    api.createInvoice.mockResolvedValue(created({ id: "f9", orderId: "o1", total: 3580 }));
    api.issueInvoice.mockResolvedValue(created({ id: "f9", number: "0001", status: "Issued", total: 3580 }));
    api.registerInvoicePayment.mockResolvedValue(created());
    render(<InvoiceForm initialOrderId="o1" />);

    expect(await screen.findByTestId("crear-orden")).toHaveValue("o1");
    await fillLines(user);
    await user.type(screen.getByTestId("crear-pago-hoy"), "2000");
    await user.click(screen.getByTestId("crear-emitir"));

    expect(api.createInvoice).toHaveBeenCalledWith(expect.objectContaining({ type: "Repair", orderId: "o1" }));
    expect(api.issueInvoice).toHaveBeenCalledWith("f9");
    expect(api.registerInvoicePayment).toHaveBeenCalledWith("f9", 2000, "Cash");
    expect(nav.push).toHaveBeenCalledWith("/panel/facturas/f9");
  });

  it("does not register a payment when the amount is zero", async () => {
    const user = userEvent.setup();
    api.createInvoice.mockResolvedValue(created());
    api.issueInvoice.mockResolvedValue(created({ number: "0002", status: "Issued" }));
    render(<InvoiceForm />);
    await screen.findByTestId("crear-garantia");
    await user.click(screen.getByTestId("crear-origen-blanco"));
    await user.type(screen.getByTestId("crear-cliente"), "Ana");
    await fillLines(user);
    await user.click(screen.getByTestId("crear-emitir"));
    expect(api.issueInvoice).toHaveBeenCalled();
    expect(api.registerInvoicePayment).not.toHaveBeenCalled();
  });

  it("shows the server error and stays on the form", async () => {
    const user = userEvent.setup();
    const { ApiError } = await import("@/lib/api/client");
    api.createInvoice.mockRejectedValue(new ApiError("FACTURA_INVALIDA", "Agrega al menos una línea."));
    render(<InvoiceForm />);
    await screen.findByTestId("crear-garantia");
    await user.click(screen.getByTestId("crear-origen-blanco"));
    await user.click(screen.getByTestId("crear-guardar"));
    expect(await screen.findByTestId("crear-error")).toHaveTextContent("Agrega al menos una línea.");
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("editing a draft saves with PUT", async () => {
    const user = userEvent.setup();
    api.updateInvoice.mockResolvedValue(created());
    const draft = created({ customerName: "Ana", lines: [{ id: "l1", description: "Mano de obra", quantity: 1, unitPrice: 3000, total: 3000 }] });
    render(<InvoiceForm invoice={draft} />);
    await screen.findByTestId("crear-garantia");
    expect(screen.getByTestId("crear-linea-descripcion-0")).toHaveValue("Mano de obra");
    await user.click(screen.getByTestId("crear-guardar"));
    expect(api.updateInvoice).toHaveBeenCalledWith("f9", expect.objectContaining({ customerName: "Ana", includeWarranty: true }));
    expect(nav.push).toHaveBeenCalledWith("/panel/facturas/f9");
  });
});
