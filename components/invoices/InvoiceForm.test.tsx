import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InvoiceDto, ProductAdminDto, Role, WarrantyDto } from "@/lib/api/types";
import { SessionContext } from "@/lib/auth/SessionProvider";
import { InvoiceForm } from "./InvoiceForm";

const api = vi.hoisted(() => ({
  getWarranties: vi.fn(), getOrders: vi.fn(), getPanelProducts: vi.fn(), createInvoice: vi.fn(), updateInvoice: vi.fn(), issueInvoice: vi.fn(), registerInvoicePayment: vi.fn(),
}));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push }) }));

function renderForm(props: Parameters<typeof InvoiceForm>[0] = {}, role: Role = "Administrator") {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <InvoiceForm {...props} />
    </SessionContext.Provider>,
  );
}

const product = (id: string, name: string, change: Partial<ProductAdminDto> = {}): ProductAdminDto => ({
  id, area: "Intercom", name, model: null, category: "SparePart", categoryName: "Repuestos", brandId: null, brandName: null, price: 2000, stock: 5,
  installMinutes: 0, isActive: true, description: null, includes: null, propertyTypes: [], usage: null, condition: null, photos: [], ...change,
});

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
  it("026.5: keeps «Guardar borrador» and «Emitir factura» in a bar fixed to the bottom on a phone", async () => {
    renderForm();
    const bar = await screen.findByTestId("crear-acciones");

    expect(bar).toHaveClass("fixed", "bottom-0", "lg:static");
    expect(bar).toContainElement(screen.getByTestId("crear-emitir"));
    expect(bar).toContainElement(screen.getByTestId("crear-guardar"));
  });

  it("previews the subtotal of the blank lines", async () => {
    const user = userEvent.setup();
    renderForm();
    await screen.findByTestId("crear-garantia");

    await user.click(screen.getByTestId("crear-origen-blanco"));
    await fillLines(user);
    expect(screen.getByTestId("crear-linea-total-0")).toHaveTextContent("RD$3,000");
    expect(screen.getByTestId("crear-subtotal")).toHaveTextContent("RD$5,000");
  });

  it("GAR-01: proposes the warranty of the type and says where to configure it when it is missing", async () => {
    const user = userEvent.setup();
    renderForm();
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
    renderForm();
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
    renderForm({ initialOrderId: "o1" });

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
    renderForm();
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
    renderForm();
    await screen.findByTestId("crear-garantia");
    await user.click(screen.getByTestId("crear-origen-blanco"));
    await user.click(screen.getByTestId("crear-guardar"));
    expect(await screen.findByTestId("crear-error")).toHaveTextContent("Agrega al menos una línea.");
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("editing a draft saves with PUT", async () => {
    const user = userEvent.setup();
    api.updateInvoice.mockResolvedValue(created());
    const draft = created({ customerName: "Ana", lines: [{ id: "l1", productId: null, description: "Mano de obra", quantity: 1, unitPrice: 3000, total: 3000 }] });
    renderForm({ invoice: draft });
    await screen.findByTestId("crear-garantia");
    expect(screen.getByTestId("crear-linea-descripcion-0")).toHaveValue("Mano de obra");
    await user.click(screen.getByTestId("crear-guardar"));
    expect(api.updateInvoice).toHaveBeenCalledWith("f9", expect.objectContaining({ customerName: "Ana", includeWarranty: true }));
    expect(nav.push).toHaveBeenCalledWith("/panel/facturas/f9");
  });

  describe("020: agregar del catálogo", () => {
    const catalog = () => {
      api.getPanelProducts.mockResolvedValue([
        product("p1", "Fuente de poder", { price: 2000 }),
        product("p2", "Botonera", { price: 2500 }),
        product("p3", "Auricular viejo", { isActive: false }),
        product("p4", "Videoportero", { category: "VideoIntercom", categoryName: "Videoporteros", price: 6500 }),
      ]);
    };

    async function openBlank(user: ReturnType<typeof userEvent.setup>) {
      await screen.findByTestId("crear-garantia");
      await user.click(screen.getByTestId("crear-origen-blanco"));
    }

    it("keeps the note about blank lines and the button to add from the catalog", async () => {
      renderForm();
      await screen.findByTestId("crear-garantia");
      expect(screen.getByText("Lo que agregues en blanco no cambia el inventario.")).toBeInTheDocument();
      expect(screen.getByTestId("crear-catalogo")).toHaveTextContent("Agregar del catálogo");
    });

    it("lists only the active spare parts with their price on a repair invoice, and searches them", async () => {
      const user = userEvent.setup();
      catalog();
      renderForm();
      await openBlank(user);

      await user.click(screen.getByTestId("crear-catalogo"));
      expect(api.getPanelProducts).toHaveBeenCalledWith("Intercom");
      expect(await screen.findByTestId("crear-catalogo-producto-p1")).toHaveTextContent("Fuente de poder");
      expect(screen.getByTestId("crear-catalogo-producto-p1")).toHaveTextContent("RD$2,000");
      expect(screen.getByTestId("crear-catalogo-producto-p2")).toBeInTheDocument();
      expect(screen.queryByTestId("crear-catalogo-producto-p3")).not.toBeInTheDocument();
      expect(screen.queryByTestId("crear-catalogo-producto-p4")).not.toBeInTheDocument();

      await user.type(screen.getByTestId("crear-catalogo-buscar"), "boton");
      expect(screen.queryByTestId("crear-catalogo-producto-p1")).not.toBeInTheDocument();
      expect(screen.getByTestId("crear-catalogo-producto-p2")).toBeInTheDocument();
    });

    it("lists the new equipment of the catalog on a new equipment invoice", async () => {
      const user = userEvent.setup();
      catalog();
      renderForm();
      await openBlank(user);
      await user.click(screen.getByTestId("crear-tipo-NewEquipment"));
      await user.click(screen.getByTestId("crear-catalogo"));

      expect(await screen.findByTestId("crear-catalogo-producto-p4")).toHaveTextContent("RD$6,500");
      expect(screen.queryByTestId("crear-catalogo-producto-p1")).not.toBeInTheDocument();
    });

    it("lists the electronics area on an electronics invoice", async () => {
      const user = userEvent.setup();
      api.getPanelProducts.mockResolvedValue([product("e1", "Bocina", { area: "Electronics", category: null, categoryName: null, price: 1800 })]);
      renderForm();
      await openBlank(user);
      await user.click(screen.getByTestId("crear-tipo-Electronics"));
      await user.click(screen.getByTestId("crear-catalogo"));

      expect(api.getPanelProducts).toHaveBeenCalledWith("Electronics");
      expect(await screen.findByTestId("crear-catalogo-producto-e1")).toHaveTextContent("RD$1,800");
    });

    it("adds a catalog line with a fixed name and price and an editable quantity, and sends only the product id and quantity", async () => {
      const user = userEvent.setup();
      catalog();
      api.createInvoice.mockResolvedValue(created());
      renderForm();
      await openBlank(user);
      await user.click(screen.getByTestId("crear-catalogo"));
      await user.click(await screen.findByTestId("crear-catalogo-producto-p1"));

      expect(screen.queryByTestId("crear-catalogo-buscar")).not.toBeInTheDocument();
      expect(screen.getByTestId("crear-linea-descripcion-0")).toHaveValue("Fuente de poder");
      expect(screen.getByTestId("crear-linea-descripcion-0")).toBeDisabled();
      expect(screen.getByTestId("crear-linea-precio-0")).toHaveValue("2000");
      expect(screen.getByTestId("crear-linea-precio-0")).toBeDisabled();
      expect(screen.getByTestId("crear-linea-cantidad-0")).toBeEnabled();

      await user.clear(screen.getByTestId("crear-linea-cantidad-0"));
      await user.type(screen.getByTestId("crear-linea-cantidad-0"), "3");
      expect(screen.getByTestId("crear-linea-total-0")).toHaveTextContent("RD$6,000");
      expect(screen.getByTestId("crear-subtotal")).toHaveTextContent("RD$6,000");

      await user.click(screen.getByTestId("crear-guardar"));
      expect(api.createInvoice).toHaveBeenCalledWith(expect.objectContaining({ lines: [{ description: null, quantity: 3, unitPrice: null, productId: "p1" }] }));
    });

    it("mixes catalog and blank lines, and adding the same product twice adds up its quantity", async () => {
      const user = userEvent.setup();
      catalog();
      renderForm();
      await openBlank(user);
      await user.click(screen.getByTestId("crear-catalogo"));
      await user.click(await screen.findByTestId("crear-catalogo-producto-p1"));
      await user.click(screen.getByTestId("crear-catalogo"));
      await user.click(await screen.findByTestId("crear-catalogo-producto-p1"));
      expect(screen.getByTestId("crear-linea-cantidad-0")).toHaveValue("2");
      expect(screen.queryByTestId("crear-linea-descripcion-1")).not.toBeInTheDocument();

      await user.click(screen.getByTestId("crear-agregar-linea"));
      await user.type(screen.getByTestId("crear-linea-descripcion-1"), "Mano de obra");
      await user.type(screen.getByTestId("crear-linea-precio-1"), "1500");
      expect(screen.getByTestId("crear-subtotal")).toHaveTextContent("RD$5,500");
    });

    it("drops the catalog lines when the type changes, because they belong to the other type", async () => {
      const user = userEvent.setup();
      catalog();
      renderForm();
      await openBlank(user);
      await user.click(screen.getByTestId("crear-catalogo"));
      await user.click(await screen.findByTestId("crear-catalogo-producto-p1"));
      await user.click(screen.getByTestId("crear-tipo-Electronics"));

      expect(screen.getByTestId("crear-linea-descripcion-0")).toHaveValue("");
      expect(screen.getByTestId("crear-linea-descripcion-0")).toBeEnabled();
    });

    it("shows loading, empty and error states for the picker", async () => {
      const user = userEvent.setup();
      const { ApiError } = await import("@/lib/api/client");
      api.getPanelProducts.mockRejectedValueOnce(new ApiError("ERROR", "No se pudo cargar el catálogo.")).mockResolvedValueOnce([]);
      renderForm();
      await openBlank(user);
      await user.click(screen.getByTestId("crear-catalogo"));

      expect(await screen.findByTestId("crear-catalogo-error")).toHaveTextContent("No se pudo cargar el catálogo.");
      await user.click(screen.getByTestId("crear-catalogo-reintentar"));
      expect(await screen.findByTestId("crear-catalogo-vacio")).toHaveTextContent("No hay productos");
    });

    it("shows the stock error of the server when issuing and keeps the draft to try again", async () => {
      const user = userEvent.setup();
      const { ApiError } = await import("@/lib/api/client");
      catalog();
      api.createInvoice.mockResolvedValue(created({ id: "f9", type: "Repair" }));
      api.updateInvoice.mockResolvedValue(created({ id: "f9" }));
      api.issueInvoice.mockRejectedValue(new ApiError("EXISTENCIA_INSUFICIENTE", "No hay existencia suficiente de Fuente de poder."));
      renderForm();
      await openBlank(user);
      await user.click(screen.getByTestId("crear-catalogo"));
      await user.click(await screen.findByTestId("crear-catalogo-producto-p1"));
      await user.click(screen.getByTestId("crear-emitir"));

      expect(await screen.findByTestId("crear-error")).toHaveTextContent("No hay existencia suficiente de Fuente de poder.");
      expect(nav.push).not.toHaveBeenCalled();
      await user.click(screen.getByTestId("crear-emitir"));
      expect(api.createInvoice).toHaveBeenCalledTimes(1);
      expect(api.updateInvoice).toHaveBeenCalledWith("f9", expect.anything());
    });

    it("keeps the product id of the catalog lines when editing a draft", async () => {
      const user = userEvent.setup();
      api.updateInvoice.mockResolvedValue(created());
      const draft = created({ lines: [{ id: "l1", productId: "p1", description: "Fuente de poder", quantity: 2, unitPrice: 2000, total: 4000 }] });
      renderForm({ invoice: draft });
      await screen.findByTestId("crear-garantia");
      expect(screen.getByTestId("crear-linea-precio-0")).toBeDisabled();
      await user.click(screen.getByTestId("crear-guardar"));
      expect(api.updateInvoice).toHaveBeenCalledWith("f9", expect.objectContaining({ lines: [{ description: null, quantity: 2, unitPrice: null, productId: "p1" }] }));
    });
  });

  describe("020: tipos de factura por rol", () => {
    const types = () => screen.getAllByTestId(/^crear-tipo-/).map((b) => b.getAttribute("data-testid"));

    it.each([
      ["Administrator", ["crear-tipo-Repair", "crear-tipo-NewEquipment", "crear-tipo-Electronics"]],
      ["Technician", ["crear-tipo-Repair", "crear-tipo-NewEquipment"]],
    ] as const)("%s sees only its types", async (role, expected) => {
      renderForm({}, role);
      await screen.findByTestId("crear-garantia");
      expect(types()).toEqual(expected);
      expect(screen.getByTestId("crear-origen-orden")).toBeInTheDocument();
    });

    it("the salesperson only has electronics, starts blank and cannot pick an order", async () => {
      api.createInvoice.mockResolvedValue(created({ type: "Electronics" }));
      const user = userEvent.setup();
      renderForm({}, "Salesperson");
      await screen.findByTestId("crear-garantia");
      expect(types()).toEqual(["crear-tipo-Electronics"]);
      expect(screen.getByTestId("crear-tipo-Electronics")).toHaveAttribute("aria-pressed", "true");
      expect(screen.queryByTestId("crear-origen-orden")).not.toBeInTheDocument();
      expect(screen.queryByTestId("crear-orden")).not.toBeInTheDocument();
      expect(api.getOrders).not.toHaveBeenCalled();

      await user.click(screen.getByTestId("crear-guardar"));
      expect(api.createInvoice).toHaveBeenCalledWith(expect.objectContaining({ type: "Electronics", orderId: null }));
    });
  });
});
