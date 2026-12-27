import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ProductDetailDto } from "@/lib/api/types";
import { addToCart, cartSignature, readCart } from "@/lib/cart/cart";
import { EMPTY_DRAFT, EQUIPMENT_STORAGE_KEY, RepairDraftProvider } from "@/lib/repair/draft";
import type { RepairDraft } from "@/lib/repair/draft";
import { EquipmentConfirmStep } from "./EquipmentConfirmStep";

const api = vi.hoisted(() => ({ createEquipmentOrder: vi.fn(), getProduct: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const quote = { status: "Covered" as const, distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null };
const product = (id: string, change: Partial<ProductDetailDto> = {}): ProductDetailDto => ({
  id, name: `Equipo ${id}`, model: null, category: "VideoIntercom", categoryName: null, brandId: null, brandName: null, price: 6500,
  installationIncluded: true, installMinutes: 60, available: true, propertyTypes: [], description: null, includes: null, warranty: null, images: [], ...change,
});

const created = { id: "o1", number: "0007", status: "Pending", trackingCode: "codigo-privado", total: 13420, appointment: { id: "a1", date: "2026-12-23", start: "11:00", end: "13:00", status: "Pending" } };

function draftFor(signature: string, change: Partial<RepairDraft> = {}): RepairDraft {
  return {
    ...EMPTY_DRAFT,
    location: { address: "Calle Duarte 12", city: "Santo Domingo Este", references: "Portón negro", latitude: 18.48, longitude: -69.83, quote },
    appointment: { hold: { id: "h1", date: "2026-12-23", start: "11:00", end: "13:00", expiresAt: "2026-12-22T15:10:00Z" }, quote },
    cartSignature: signature,
    ...change,
  };
}

function renderStep(change: Partial<RepairDraft> = {}) {
  window.sessionStorage.setItem(EQUIPMENT_STORAGE_KEY, JSON.stringify(draftFor(cartSignature(readCart()), change)));
  render(
    <RepairDraftProvider storageKey={EQUIPMENT_STORAGE_KEY}>
      <EquipmentConfirmStep />
    </RepairDraftProvider>,
  );
}

async function fillAndAccept() {
  await userEvent.type(await screen.findByTestId("confirmar-nombre"), "Ana Pérez");
  await userEvent.type(screen.getByTestId("confirmar-celular"), "809 555 0100");
  await userEvent.type(screen.getByTestId("confirmar-correo"), "ana@correo.com");
  await userEvent.click(screen.getByTestId("confirmar-terminos"));
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  Object.values(api).forEach((m) => m.mockReset());
  api.getProduct.mockImplementation(async (id: string) => product(id));
  api.createEquipmentOrder.mockResolvedValue(created);
  addToCart("a", 2);
});

describe("EquipmentConfirmStep — Revisa y envía (EQU-03)", () => {
  it("lists the equipment with the price of the moment, the distance, the appointment and the total without a base fee", async () => {
    renderStep();

    expect(await screen.findByTestId("confirmar-linea-a")).toHaveTextContent("Equipo a");
    expect(screen.getByTestId("confirmar-linea-a")).toHaveTextContent("2 × RD$6,500");
    expect(screen.getByTestId("confirmar-linea-a")).toHaveTextContent("RD$13,000");
    expect(screen.getByTestId("confirmar-total")).toHaveTextContent("RD$13,000");
    expect(screen.queryByTestId("confirmar-distancia")).not.toBeInTheDocument();
    expect(screen.queryByText(/distancia/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/RD\$420/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Evaluación/)).not.toBeInTheDocument();
    expect(screen.getByTestId("confirmar-direccion")).toHaveTextContent("Calle Duarte 12, Santo Domingo Este");
    expect(screen.getByTestId("confirmar-cita")).toHaveTextContent("Miércoles 23, 11:00 a. m.");
    expect(screen.getByTestId("confirmar-equipos-cambiar")).toHaveAttribute("href", "/carrito");
    expect(screen.getByTestId("confirmar-direccion-cambiar")).toHaveAttribute("href", "/comprar/ubicacion");
    expect(screen.getByTestId("confirmar-cita-cambiar")).toHaveAttribute("href", "/comprar/cita");
  });

  it("sends the cart items and the data of the draft, with no repair fields, then empties the cart and the draft", async () => {
    renderStep();
    await fillAndAccept();
    await userEvent.click(screen.getByTestId("confirmar-pago-Transfer"));
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    await waitFor(() => expect(api.createEquipmentOrder).toHaveBeenCalledTimes(1));
    expect(api.createEquipmentOrder).toHaveBeenCalledWith({
      address: "Calle Duarte 12", city: "Santo Domingo Este", reference: "Portón negro", latitude: 18.48, longitude: -69.83, holdId: "h1",
      name: "Ana Pérez", phone: "809 555 0100", email: "ana@correo.com", paymentMethod: "Transfer", acceptedTerms: true,
      items: [{ productId: "a", quantity: 2 }],
    });
    expect(await screen.findByTestId("confirmar-listo")).toBeInTheDocument();
    expect(readCart()).toEqual([]);
    expect(window.sessionStorage.getItem(EQUIPMENT_STORAGE_KEY)).toBeNull();
  });

  it("shows the order number, the total and a link to the tracking page", async () => {
    renderStep();
    await fillAndAccept();
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(await screen.findByTestId("confirmar-orden")).toHaveTextContent("Orden 0007");
    expect(screen.getByTestId("confirmar-listo-total")).toHaveTextContent("RD$13,420");
    expect(screen.getByTestId("confirmar-listo")).toHaveTextContent("Tu cita de instalación está pendiente");
    expect(screen.getByTestId("confirmar-listo-ver-orden")).toHaveAttribute("href", "/mi-orden/codigo-privado");
    expect(screen.getByTestId("confirmar-listo-contacto")).toHaveTextContent("Te mandamos los detalles a ana@correo.com.");
    expect(screen.getByTestId("confirmar-listo-enlace")).toHaveTextContent("Guarda este enlace para ver tu orden");
  });

  it("REP-08: the phone is «Celular con WhatsApp» and the email is optional with the recommendation", async () => {
    renderStep();

    expect(await screen.findByLabelText("Celular con WhatsApp")).toBe(screen.getByTestId("confirmar-celular"));
    expect(screen.getByLabelText("Correo (opcional)")).toBe(screen.getByTestId("confirmar-correo"));
    expect(screen.getByTestId("confirmar-correo-ayuda")).toHaveTextContent("Recomendado: te avisamos por aquí de cada cambio de tu orden. Si no lo pones, te escribimos por WhatsApp.");
  });

  it("REP-08: without an email it sends without the field, shows the link of the order and the WhatsApp note", async () => {
    renderStep();
    await userEvent.type(await screen.findByTestId("confirmar-nombre"), "Ana Pérez");
    await userEvent.type(screen.getByTestId("confirmar-celular"), "809 555 0100");
    await userEvent.click(screen.getByTestId("confirmar-terminos"));
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(await screen.findByTestId("confirmar-listo")).toBeInTheDocument();
    expect(screen.queryByTestId("confirmar-correo-error")).not.toBeInTheDocument();
    expect(api.createEquipmentOrder.mock.calls[0][0]).not.toHaveProperty("email");
    expect(screen.getByTestId("confirmar-listo-contacto")).toHaveTextContent("Te escribiremos por WhatsApp al número 809 555 0100.");
    expect(screen.getByTestId("confirmar-listo-enlace-url")).toHaveTextContent("/mi-orden/codigo-privado");
    expect(screen.getByTestId("confirmar-listo-ver-orden")).toHaveAttribute("href", "/mi-orden/codigo-privado");
  });

  it("REP-08: a badly written email shows its error, keeps the recommendation and does not send", async () => {
    renderStep();
    await userEvent.type(await screen.findByTestId("confirmar-nombre"), "Ana Pérez");
    await userEvent.type(screen.getByTestId("confirmar-celular"), "809 555 0100");
    await userEvent.type(screen.getByTestId("confirmar-correo"), "ana@");
    await userEvent.click(screen.getByTestId("confirmar-terminos"));
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(screen.getByTestId("confirmar-correo-error")).toBeInTheDocument();
    expect(screen.getByTestId("confirmar-correo-ayuda")).toBeInTheDocument();
    expect(api.createEquipmentOrder).not.toHaveBeenCalled();
  });

  it("does not send without accepting the terms", async () => {
    renderStep();
    await userEvent.type(await screen.findByTestId("confirmar-nombre"), "Ana Pérez");
    await userEvent.type(screen.getByTestId("confirmar-celular"), "809 555 0100");
    await userEvent.type(screen.getByTestId("confirmar-correo"), "ana@correo.com");
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(screen.getByTestId("confirmar-terminos-error")).toBeInTheDocument();
    expect(api.createEquipmentOrder).not.toHaveBeenCalled();
  });

  it("EQU-02: says how many are left when the stock is not enough, links to the cart and keeps the cart", async () => {
    api.createEquipmentOrder.mockRejectedValue(
      new ApiError("EXISTENCIA_INSUFICIENTE", "No hay existencia suficiente. Equipo a: quedan 1.", undefined, { lines: [{ productId: "a", name: "Equipo a", available: 1 }] }),
    );
    renderStep();
    await fillAndAccept();
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(await screen.findByTestId("confirmar-existencia-a")).toHaveTextContent("Equipo a: quedan 1");
    expect(screen.getByTestId("confirmar-corregir")).toHaveAttribute("href", "/carrito");
    expect(readCart()).toEqual([{ id: "a", quantity: 2 }]);
    expect(screen.getByTestId("confirmar-nombre")).toHaveValue("Ana Pérez");
  });

  it("says «ya no quedan» when nothing is left", async () => {
    api.createEquipmentOrder.mockRejectedValue(
      new ApiError("EXISTENCIA_INSUFICIENTE", "No hay existencia suficiente.", undefined, { lines: [{ productId: "a", name: "Equipo a", available: 0 }] }),
    );
    renderStep();
    await fillAndAccept();
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(await screen.findByTestId("confirmar-existencia-a")).toHaveTextContent("Equipo a: ya no quedan");
  });

  it("explains an equipment without installation online and points to the cart", async () => {
    api.createEquipmentOrder.mockRejectedValue(new ApiError("PRODUCTO_SIN_INSTALACION", "Equipo a no se puede ordenar en línea. Escríbenos por WhatsApp.", undefined, { productId: "a", name: "Equipo a" }));
    renderStep();
    await fillAndAccept();
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(await screen.findByTestId("confirmar-error")).toHaveTextContent("WhatsApp");
    expect(screen.getByTestId("confirmar-corregir")).toHaveAttribute("href", "/carrito");
  });

  it("points to the location when it is out of the zone", async () => {
    api.createEquipmentOrder.mockRejectedValue(new ApiError("FUERA_DE_COBERTURA", "Esa dirección queda a más de 15 km."));
    renderStep();
    await fillAndAccept();
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(await screen.findByTestId("confirmar-error")).toHaveTextContent("más de 15 km");
    expect(screen.getByTestId("confirmar-corregir")).toHaveAttribute("href", "/comprar/ubicacion");
  });

  it("asks for another hour when the hour is gone, keeping everything else", async () => {
    api.createEquipmentOrder.mockRejectedValue(new ApiError("HORA_NO_DISPONIBLE", "Esa hora ya no está disponible."));
    renderStep();
    await fillAndAccept();
    await userEvent.click(screen.getByTestId("confirmar-enviar"));

    expect(await screen.findByTestId("confirmar-error")).toHaveTextContent("Esa hora ya no está disponible");
    expect(screen.getByTestId("confirmar-corregir")).toHaveAttribute("href", "/comprar/cita");
    expect(screen.getByTestId("confirmar-correo")).toHaveValue("ana@correo.com");
  });

  it("with an empty cart it asks to choose equipment first", async () => {
    window.localStorage.clear();
    renderStep();

    expect(await screen.findByTestId("confirmar-carrito-vacio")).toBeInTheDocument();
    expect(screen.getByTestId("confirmar-catalogo")).toHaveAttribute("href", "/equipos");
  });

  it("without the previous steps it sends the customer back to the cart", async () => {
    renderStep({ location: null, appointment: null });

    expect(await screen.findByTestId("confirmar-incompleto")).toBeInTheDocument();
    expect(screen.getByTestId("confirmar-incompleto-enlace")).toHaveAttribute("href", "/carrito");
  });

  it("if the cart changed after choosing the hour, the hour is outdated and sending is blocked", async () => {
    renderStep({ cartSignature: "otro:1" });

    expect(await screen.findByTestId("confirmar-hora-vencida")).toHaveTextContent("Cambiaste el carrito");
    expect(screen.getByTestId("confirmar-hora-vencida-enlace")).toHaveAttribute("href", "/comprar/cita");
    expect(screen.getByTestId("confirmar-enviar")).toBeDisabled();
  });

  it("blocks sending while an equipment of the cart is no longer available", async () => {
    api.getProduct.mockRejectedValue(new ApiError("PRODUCTO_NO_ENCONTRADO", "No encontramos ese equipo."));
    renderStep();

    expect(await screen.findByTestId("confirmar-linea-aviso-a")).toHaveTextContent("ya no está disponible");
    expect(screen.getByTestId("confirmar-enviar")).toBeDisabled();
    expect(screen.getByTestId("confirmar-corregir-carrito")).toHaveAttribute("href", "/carrito");
  });

  it("without a measured distance the server saves no total, so the screen says it is confirmed and shows no distance fee", async () => {
    renderStep({ appointment: { hold: null, quote: { ...quote, status: "Unavailable", distanceKm: 0, distanceFee: 0, baseFee: 0, total: 0 } } });

    expect(await screen.findByTestId("confirmar-total")).toHaveTextContent("Lo confirmamos contigo");
    expect(screen.queryByTestId("confirmar-distancia")).not.toBeInTheDocument();
    expect(screen.getByTestId("confirmar-cita")).toHaveTextContent("Te escribiremos para coordinar la instalación");
  });
});
