import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { InvoiceListDto } from "@/lib/api/types";
import { setViewport } from "@/test-utils/viewport";
import { InvoicesView } from "./InvoicesView";

const api = vi.hoisted(() => ({ getInvoices: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const list = (change: Partial<InvoiceListDto> = {}): InvoiceListDto => ({
  summary: { month: "2026-12", billed: 29145, collected: 23500, pending: 5645 },
  items: [
    { id: "f1", number: "0001", date: "2026-12-23T15:00:00Z", customerName: "Ana Pérez", type: "Repair", total: 3580, balance: 1580, status: "PartiallyPaid" },
    { id: "f2", number: null, date: "2026-12-22T15:00:00Z", customerName: "José Marte", type: "Electronics", total: 1305, balance: 1305, status: "Draft" },
  ],
  ...change,
});

beforeEach(() => api.getInvoices.mockReset());

describe("InvoicesView", () => {
  it("shows the summary and one row per invoice, with the draft without number", async () => {
    api.getInvoices.mockResolvedValue(list());
    render(<InvoicesView />);

    expect(await screen.findByTestId("facturas-fila-f1")).toHaveTextContent("0001");
    expect(screen.getByTestId("facturas-resumen-facturado")).toHaveTextContent("RD$29,145");
    expect(screen.getByTestId("facturas-resumen-cobrado")).toHaveTextContent("RD$23,500");
    expect(screen.getByTestId("facturas-resumen-por-cobrar")).toHaveTextContent("RD$5,645");
    expect(screen.getByTestId("facturas-estado-f1")).toHaveTextContent("Pago parcial");
    expect(screen.getByTestId("facturas-tipo-f1")).toHaveTextContent("Reparación");
    expect(screen.getByTestId("facturas-fila-f2")).toHaveTextContent("Sin número");
    expect(screen.getByTestId("facturas-estado-f2")).toHaveTextContent("Borrador");
    expect(screen.queryByText(/Excel/)).not.toBeInTheDocument();
  });

  it("filters by tab and by search", async () => {
    api.getInvoices.mockResolvedValue(list());
    render(<InvoicesView />);
    await screen.findByTestId("facturas-fila-f1");

    await userEvent.click(screen.getByTestId("facturas-filtro-unpaid"));
    expect(api.getInvoices).toHaveBeenLastCalledWith("Unpaid", undefined);

    await userEvent.type(screen.getByTestId("facturas-buscar"), "Ana");
    await vi.waitFor(() => expect(api.getInvoices).toHaveBeenLastCalledWith("Unpaid", "Ana"));
  });

  it("shows the empty state", async () => {
    api.getInvoices.mockResolvedValue(list({ items: [] }));
    render(<InvoicesView />);
    expect(await screen.findByTestId("facturas-vacio")).toHaveTextContent("No hay facturas");
  });

  it("shows the error and retries", async () => {
    api.getInvoices.mockRejectedValueOnce(new ApiError("X", "Falló la carga.")).mockResolvedValueOnce(list());
    render(<InvoicesView />);
    expect(await screen.findByTestId("facturas-error")).toHaveTextContent("Falló la carga.");
    await userEvent.click(screen.getByTestId("facturas-reintentar"));
    expect(await screen.findByTestId("facturas-fila-f1")).toBeInTheDocument();
  });

  it("links to create an invoice", async () => {
    api.getInvoices.mockResolvedValue(list());
    render(<InvoicesView />);
    expect(await screen.findByTestId("facturas-crear")).toHaveAttribute("href", "/panel/facturas/nueva");
  });
});

// 026.5: de 768 px en adelante la lista es una tabla con los mismos datos.
describe("InvoicesView — table on wide screens (026.5, RSP-03)", () => {
  it("shows the same invoices as table rows with number, customer, date, type, total, balance and status", async () => {
    setViewport(1280);
    api.getInvoices.mockResolvedValue(list());
    render(<InvoicesView />);

    const table = await screen.findByRole("table", { name: "Facturas" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Factura", "Cliente", "Fecha", "Tipo", "Total", "Saldo", "Estado"]);
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(screen.getByTestId("facturas-numero-f1")).toHaveTextContent("0001");
    expect(screen.getByTestId("facturas-fila-f1")).toHaveTextContent("Ana Pérez");
    expect(screen.getByTestId("facturas-fecha-f1")).toHaveTextContent("23 dic.");
    expect(screen.getByTestId("facturas-tipo-f1")).toHaveTextContent("Reparación");
    expect(screen.getByTestId("facturas-total-f1")).toHaveTextContent("RD$3,580");
    expect(screen.getByTestId("facturas-saldo-f1")).toHaveTextContent("RD$1,580");
    expect(screen.getByTestId("facturas-estado-f1")).toHaveTextContent("Pago parcial");
    expect(screen.getByTestId("facturas-fila-f2")).toHaveTextContent("Sin número");
    expect(screen.queryByTestId("facturas-saldo-f2")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("facturas-fila-f1")).getByRole("link")).toHaveAttribute("href", "/panel/facturas/f1");
  });

  it("on a phone the same invoices are cards", async () => {
    setViewport(360);
    api.getInvoices.mockResolvedValue(list());
    render(<InvoicesView />);

    expect(await screen.findByTestId("facturas-fila-f1")).toHaveAttribute("href", "/panel/facturas/f1");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
