import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { StoreOrderCreatedDto } from "@/lib/api/types";
import { saveStoreResult } from "@/lib/store/result";
import { StoreConfirmation } from "./StoreConfirmation";

const order = (change: Partial<StoreOrderCreatedDto> = {}): StoreOrderCreatedDto => ({
  id: "o1", number: "0007", status: "Pending", trackingCode: "code-1", total: 64000, paymentMethod: "Cash",
  pickup: { pointId: "p1", pointName: "Punto Centro", pointAddress: "Calle 1", date: "2026-12-24", start: "10:00", end: "11:00" },
  lines: [{ name: "Laptop Lenovo", quantity: 2, unitPrice: 32000, subtotal: 64000 }], transferAccounts: null, releaseAt: "2026-12-26T14:00:00Z", ...change,
});

beforeEach(() => window.sessionStorage.clear());

describe("StoreConfirmation", () => {
  it("shows the number, the point, the hour, the lines, the total and the link to Mi orden", async () => {
    saveStoreResult(order());
    render(<StoreConfirmation />);

    expect(await screen.findByTestId("confirmacion-orden")).toHaveTextContent("Orden 0007");
    expect(screen.getByTestId("confirmacion-punto")).toHaveTextContent("Punto Centro");
    expect(screen.getByTestId("confirmacion-direccion")).toHaveTextContent("Calle 1");
    expect(screen.getByTestId("confirmacion-hora")).toHaveTextContent("Jueves 24, 10:00 a. m. a 11:00 a. m.");
    expect(screen.getByTestId("confirmacion-linea-0")).toHaveTextContent("Laptop Lenovo 2 × RD$32,000");
    expect(screen.getByTestId("confirmacion-total")).toHaveTextContent("RD$64,000");
    expect(screen.getByTestId("confirmacion-pago")).toHaveTextContent("efectivo al recoger");
    expect(screen.queryByTestId("confirmacion-cuentas")).not.toBeInTheDocument();
    expect(screen.getByTestId("confirmacion-plazo")).toHaveTextContent("48 horas");
    expect(screen.getByTestId("confirmacion-ver-orden")).toHaveAttribute("href", "/mi-orden/code-1");
  });

  it("REP-08: shows the private link with «Copiar enlace» and the contact note, with an email", async () => {
    saveStoreResult(order(), { phone: "8095550100", email: "ana@correo.com" });
    render(<StoreConfirmation />);

    expect(await screen.findByTestId("confirmacion-listo-enlace")).toHaveTextContent("Guarda este enlace para ver tu orden");
    expect(screen.getByTestId("confirmacion-listo-enlace-url")).toHaveTextContent("/mi-orden/code-1");
    expect(screen.getByTestId("confirmacion-listo-copiar")).toHaveTextContent("Copiar enlace");
    expect(screen.getByTestId("confirmacion-listo-contacto")).toHaveTextContent("Te mandamos los detalles a ana@correo.com.");
  });

  it("REP-08: without an email says we will write by WhatsApp to the number", async () => {
    saveStoreResult(order(), { phone: "809 555 0100", email: null });
    render(<StoreConfirmation />);

    expect(await screen.findByTestId("confirmacion-listo-contacto")).toHaveTextContent("Te escribiremos por WhatsApp al número 809 555 0100.");
  });

  it("TIE-02: with transfer it shows the bank accounts", async () => {
    saveStoreResult(order({ paymentMethod: "Transfer", transferAccounts: { accounts: [{ bank: "Banco Uno", holder: "FLT Technologies", number: "000-111" }, { bank: "Banco Dos", holder: "FLT Technologies", number: "222" }] } }));
    render(<StoreConfirmation />);

    expect(await screen.findByTestId("confirmacion-cuentas")).toBeInTheDocument();
    expect(screen.getByTestId("confirmacion-cuenta-0")).toHaveTextContent("Banco Uno");
    expect(screen.getByTestId("confirmacion-cuenta-0")).toHaveTextContent("FLT Technologies");
    expect(screen.getByTestId("confirmacion-cuenta-0")).toHaveTextContent("000-111");
    expect(screen.getByTestId("confirmacion-cuenta-1")).toHaveTextContent("Banco Dos");
    expect(screen.queryByTestId("confirmacion-pago")).not.toBeInTheDocument();
  });

  it("without a recent order there is nothing to confirm", async () => {
    render(<StoreConfirmation />);
    expect(await screen.findByTestId("confirmacion-vacia")).toBeInTheDocument();
    expect(screen.getByTestId("confirmacion-catalogo")).toHaveAttribute("href", "/electronicos");
  });
});
