import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { PickupHoursDto, ProductDetailDto, StoreOrderCreatedDto } from "@/lib/api/types";
import { addToCart, readCart } from "@/lib/cart/cart";
import { RepairDraftProvider, STORE_STORAGE_KEY } from "@/lib/repair/draft";
import { readStoreResult } from "@/lib/store/result";
import { BusinessProvider } from "@/lib/site/business";
import { StorePickupStep } from "./StorePickupStep";

const api = vi.hoisted(() => ({ getPublicBusiness: vi.fn(), getProduct: vi.fn(), getPublicPickupPoints: vi.fn(), getPickupHours: vi.fn(), getTransferAccounts: vi.fn(), createStoreOrder: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, back: vi.fn() }) }));

const laptop = (id: string, change: Partial<ProductDetailDto> = {}): ProductDetailDto => ({
  id, name: `Laptop ${id}`, model: null, category: "Laptop", categoryName: "Laptops", brandId: null, brandName: null, price: 32000,
  installationIncluded: false, installMinutes: 0, available: true, propertyTypes: [], description: null, includes: null, warranty: null, images: [],
  usage: "Used", condition: "Batería al 80 %", ...change,
});

const hours = (pointId: string): PickupHoursDto => ({
  pointId,
  days: [
    { date: "2026-12-24", slots: [{ start: "10:00", end: "11:00" }, { start: "15:00", end: "16:00" }] },
    { date: "2026-12-25", slots: [] },
    { date: "2026-12-26", slots: [{ start: "09:00", end: "10:00" }] },
  ],
});

const created = (change: Partial<StoreOrderCreatedDto> = {}): StoreOrderCreatedDto => ({
  id: "o1", number: "0007", status: "Pending", trackingCode: "code-1", total: 64000, paymentMethod: "Cash",
  pickup: { pointId: "p1", pointName: "Punto Centro", pointAddress: "Calle 1", date: "2026-12-24", start: "10:00", end: "11:00" },
  lines: [{ name: "Laptop t1", quantity: 2, unitPrice: 32000, subtotal: 64000 }], transferAccounts: null, releaseAt: "2026-12-26T14:00:00Z", ...change,
});

const wrap = () => (
  <BusinessProvider>
    <RepairDraftProvider storageKey={STORE_STORAGE_KEY}>
      <StorePickupStep />
    </RepairDraftProvider>
  </BusinessProvider>
);

async function fillContact(terms = true) {
  await userEvent.type(await screen.findByTestId("recogida-nombre"), "Ana Pérez");
  await userEvent.type(screen.getByTestId("recogida-celular"), "8095550100");
  await userEvent.type(screen.getByTestId("recogida-correo"), "ana@correo.com");
  if (terms) await userEvent.click(screen.getByTestId("recogida-terminos"));
}

async function chooseHour() {
  await userEvent.click(await screen.findByTestId("recogida-dia-2026-12-24"));
  await userEvent.click(screen.getByTestId("recogida-hora-10:00"));
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  for (const fn of Object.values(api)) fn.mockReset();
  push.mockReset();
  addToCart("t1", 2, "electronics");
  api.getPublicBusiness.mockResolvedValue({ name: "FLT Technologies", phone: "809-555-0100", whatsApp: "+1 809 555 0101", email: "ventas@flt.example", city: "Santo Domingo Este" });
  api.getProduct.mockImplementation(async (id: string) => laptop(id));
  api.getPublicPickupPoints.mockResolvedValue([
    { id: "p1", name: "Punto Centro", address: "Calle 1", latitude: 18.4861, longitude: -69.8312 },
    { id: "p2", name: "Punto Norte", address: "Calle 2", latitude: 18.5, longitude: -69.9 },
    { id: "p3", name: "Punto Viejo", address: "Calle 3", latitude: null, longitude: null },
  ]);
  api.getPickupHours.mockImplementation(async (id: string) => hours(id));
  api.getTransferAccounts.mockResolvedValue({ accounts: [{ bank: "Banco Uno", holder: "FLT", number: "000-1" }] });
});

describe("StorePickupStep — Recoge tu orden (025)", () => {
  it("shows the points (the first one chosen), only the days with hours, the hours of the day and the total", async () => {
    render(wrap());

    expect(await screen.findByRole("heading", { name: "Recoge tu orden" })).toBeInTheDocument();
    expect(await screen.findByTestId("recogida-punto-p1")).toHaveTextContent("Punto Centro");
    await waitFor(() => expect(screen.getByTestId("recogida-punto-p1").querySelector("input")).toBeChecked());
    expect(screen.getByTestId("recogida-punto-p2")).toHaveTextContent("Calle 2");
    expect(await screen.findByTestId("recogida-dia-2026-12-24")).toHaveTextContent("Jue 24");
    expect(screen.queryByTestId("recogida-dia-2026-12-25")).not.toBeInTheDocument();
    expect(screen.getByTestId("recogida-hora-10:00")).toHaveTextContent("10:00 a. m.");
    expect(screen.getByTestId("recogida-hora-15:00")).toHaveTextContent("3:00 p. m.");
    expect(await screen.findByTestId("recogida-linea-t1")).toHaveTextContent("Laptop t1");
    expect(screen.getByTestId("recogida-total")).toHaveTextContent("RD$64,000");
    expect(screen.getByTestId("recogida-plazo")).toHaveTextContent("48 horas después de la hora elegida");
  });

  it("changing the point asks for its hours and clears the chosen hour", async () => {
    render(wrap());
    await chooseHour();

    await userEvent.click(screen.getByTestId("recogida-punto-p2").querySelector("input")!);

    await waitFor(() => expect(api.getPickupHours).toHaveBeenCalledWith("p2"));
    expect(screen.getByTestId("recogida-hora-10:00")).toHaveAttribute("aria-pressed", "false");
  });

  it("TIE-02: offers cash and transfer only when there are bank accounts", async () => {
    const { unmount } = render(wrap());
    expect(await screen.findByTestId("recogida-pago-Transfer")).toBeInTheDocument();
    expect(screen.getByTestId("recogida-pago-Cash")).toBeChecked();
    unmount();

    api.getTransferAccounts.mockResolvedValue({ accounts: [] });
    render(wrap());
    await screen.findByTestId("recogida-punto-p1");
    expect(screen.getByTestId("recogida-pago-Cash")).toBeInTheDocument();
    expect(screen.queryByTestId("recogida-pago-Transfer")).not.toBeInTheDocument();
  });

  it("asks for the pickup, the contact data and the terms before sending", async () => {
    render(wrap());
    await userEvent.click(await screen.findByTestId("recogida-enviar"));

    expect(await screen.findByTestId("recogida-error-recogida")).toHaveTextContent("Elige el punto, el día y la hora");
    expect(screen.getByTestId("recogida-nombre")).toBeInvalid();
    expect(screen.getByTestId("recogida-terminos-error")).toBeInTheDocument();
    expect(api.createStoreOrder).not.toHaveBeenCalled();
  });

  it("sends the order with ids and quantities only, empties the electronics cart (not the equipment) and opens the confirmation", async () => {
    addToCart("e1", 1);
    api.createStoreOrder.mockResolvedValue(created());
    render(wrap());
    await chooseHour();
    await fillContact();

    await userEvent.click(screen.getByTestId("recogida-enviar"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/comprar-electronicos/confirmar"));
    expect(api.createStoreOrder).toHaveBeenCalledWith({
      pickupPointId: "p1", date: "2026-12-24", start: "10:00", name: "Ana Pérez", phone: "8095550100", email: "ana@correo.com", paymentMethod: "Cash",
      acceptedTerms: true, items: [{ productId: "t1", quantity: 2 }],
    });
    expect(readStoreResult()?.contact).toEqual({ phone: "8095550100", email: "ana@correo.com" });
    expect(readCart()).toEqual([{ id: "e1", quantity: 1 }]);
    expect(readStoreResult()?.number).toBe("0007");
    expect(window.sessionStorage.getItem(STORE_STORAGE_KEY)).toBeNull();
  });

  it("REP-08: the phone is «Celular con WhatsApp», the email is optional with the recommendation and a bad one blocks sending", async () => {
    render(wrap());
    await chooseHour();

    expect(await screen.findByLabelText("Celular con WhatsApp")).toBe(screen.getByTestId("recogida-celular"));
    expect(screen.getByLabelText("Correo (opcional)")).toBe(screen.getByTestId("recogida-correo"));
    expect(screen.getByTestId("recogida-correo-ayuda")).toHaveTextContent("Recomendado: te avisamos por aquí de cada cambio de tu orden. Si no lo pones, te escribimos por WhatsApp.");

    await fillContact();
    await userEvent.clear(screen.getByTestId("recogida-correo"));
    await userEvent.type(screen.getByTestId("recogida-correo"), "ana@");
    await userEvent.click(screen.getByTestId("recogida-enviar"));

    expect(screen.getByTestId("recogida-correo-error")).toBeInTheDocument();
    expect(screen.getByTestId("recogida-correo-ayuda")).toBeInTheDocument();
    expect(api.createStoreOrder).not.toHaveBeenCalled();
  });

  it("REP-08: without an email it sends without the field and keeps the contact for the confirmation", async () => {
    api.createStoreOrder.mockResolvedValue(created());
    render(wrap());
    await chooseHour();
    await userEvent.type(await screen.findByTestId("recogida-nombre"), "Ana Pérez");
    await userEvent.type(screen.getByTestId("recogida-celular"), "809 555 0100");
    await userEvent.click(screen.getByTestId("recogida-terminos"));

    await userEvent.click(screen.getByTestId("recogida-enviar"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/comprar-electronicos/confirmar"));
    expect(api.createStoreOrder.mock.calls[0][0]).not.toHaveProperty("email");
    expect(readStoreResult()?.contact).toEqual({ phone: "809 555 0100", email: null });
  });

  it("sends the transfer method when chosen", async () => {
    api.createStoreOrder.mockResolvedValue(created({ paymentMethod: "Transfer" }));
    render(wrap());
    await chooseHour();
    await fillContact();
    await userEvent.click(await screen.findByTestId("recogida-pago-Transfer"));

    await userEvent.click(screen.getByTestId("recogida-enviar"));

    await waitFor(() => expect(api.createStoreOrder).toHaveBeenCalledWith(expect.objectContaining({ paymentMethod: "Transfer" })));
  });

  it("TIE-05: a sold out product says «agotado» and one with fewer units says «quedan N»; the cart and the data are kept", async () => {
    addToCart("t2", 3, "electronics");
    api.createStoreOrder.mockRejectedValue(
      new ApiError("EXISTENCIA_INSUFICIENTE", "No hay existencia.", undefined, { lines: [{ productId: "t1", name: "Laptop t1", available: 0 }, { productId: "t2", name: "Laptop t2", available: 2 }] }),
    );
    render(wrap());
    await chooseHour();
    await fillContact();

    await userEvent.click(screen.getByTestId("recogida-enviar"));

    expect(await screen.findByTestId("recogida-existencia-t1")).toHaveTextContent("Laptop t1: agotado");
    expect(screen.getByTestId("recogida-existencia-t2")).toHaveTextContent("Laptop t2: quedan 2");
    expect(screen.getByTestId("recogida-corregir")).toHaveAttribute("href", "/carrito?pestana=electronicos");
    expect(readCart()).toHaveLength(2);
    expect(screen.getByTestId("recogida-nombre")).toHaveValue("Ana Pérez");
    expect(push).not.toHaveBeenCalled();
  });

  it("when the hour is taken, it says so, asks for the hours again and keeps the rest", async () => {
    api.createStoreOrder.mockRejectedValue(new ApiError("HORA_NO_DISPONIBLE", "Esa hora ya no está disponible."));
    render(wrap());
    await chooseHour();
    await fillContact();
    const before = api.getPickupHours.mock.calls.length;

    await userEvent.click(screen.getByTestId("recogida-enviar"));

    expect(await screen.findByTestId("recogida-error")).toHaveTextContent("Esa hora ya no está disponible");
    await waitFor(() => expect(api.getPickupHours.mock.calls.length).toBeGreaterThan(before));
    await waitFor(() => expect(screen.getByTestId("recogida-hora-10:00")).toHaveAttribute("aria-pressed", "false"));
    expect(screen.getByTestId("recogida-correo")).toHaveValue("ana@correo.com");
  });

  it("an empty electronics cart sends back to the shop", async () => {
    window.localStorage.clear();
    render(wrap());

    expect(await screen.findByTestId("recogida-carrito-vacio")).toBeInTheDocument();
    expect(screen.getByTestId("recogida-catalogo")).toHaveAttribute("href", "/electronicos");
  });

  it("blocks sending a sold out product and offers to change the cart", async () => {
    api.getProduct.mockResolvedValue(laptop("t1", { available: false }));
    render(wrap());

    expect(await screen.findByTestId("recogida-linea-aviso-t1")).toHaveTextContent("Agotado");
    expect(screen.getByTestId("recogida-enviar")).toBeDisabled();
    expect(screen.getByTestId("recogida-corregir-carrito")).toBeInTheDocument();
  });

  it("without pickup points with hours it says so, and a failure to load them can be retried", async () => {
    api.getPublicPickupPoints.mockRejectedValueOnce(new ApiError("ERROR", "Falló.")).mockResolvedValueOnce([]);
    render(wrap());

    expect(await screen.findByTestId("recogida-puntos-error")).toHaveTextContent("Falló.");
    await userEvent.click(screen.getByTestId("recogida-puntos-reintentar"));
    expect(await screen.findByTestId("recogida-sin-puntos")).toBeInTheDocument();
  });

  it("the no-points notice no longer mentions WhatsApp", async () => {
    api.getPublicPickupPoints.mockResolvedValue([]);
    render(wrap());

    expect(await screen.findByTestId("recogida-sin-puntos")).toHaveTextContent(/^Por ahora no hay puntos de recogida con horas disponibles\. Vuelve más tarde\.$/);
  });
});

const OTHER_MESSAGE = "Hola, quiero recoger mi pedido de electrónicos en otro punto de encuentro. Equipos: 2 × Laptop t1.";

describe("StorePickupStep — otro punto por WhatsApp (TIE-09)", () => {
  it("with points, the block shows the exact texts and a link to the business WhatsApp with the message and the cart's equipment", async () => {
    render(wrap());

    const block = await screen.findByTestId("recogida-otro-punto");
    expect(block).toHaveTextContent("¿Ningún punto te queda bien?");
    expect(block).toHaveTextContent("Escríbenos por WhatsApp para acordar otro punto de encuentro. Tiene un costo adicional.");
    const link = await screen.findByTestId("recogida-otro-punto-whatsapp");
    await waitFor(() => expect(link).toHaveAttribute("href", `https://wa.me/18095550101?text=${encodeURIComponent(OTHER_MESSAGE)}`));
    expect(link).toHaveTextContent("Acordar otro punto por WhatsApp");
    expect(link).toHaveTextContent("(se abre en otra pestaña)");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(block).not.toHaveTextContent(/RD\$|\d,\d{3}/);
  });

  it("it sits after the points (and their map hint) and before the day, outside the points' fieldset", async () => {
    render(wrap());

    const block = await screen.findByTestId("recogida-otro-punto");
    const hint = screen.getByText("Mira dónde queda cada punto antes de elegirlo.");
    expect(block.closest("fieldset")).toBeNull();
    expect(hint.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(block.compareDocumentPosition(await screen.findByTestId("recogida-dia-2026-12-24")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("without points with hours it shows the new notice and the block too", async () => {
    api.getPublicPickupPoints.mockResolvedValue([]);
    render(wrap());

    expect(await screen.findByTestId("recogida-sin-puntos")).toBeInTheDocument();
    expect(await screen.findByTestId("recogida-otro-punto-whatsapp")).toHaveAttribute("href", expect.stringContaining("https://wa.me/18095550101?text="));
  });

  it("without a WhatsApp number configured the block does not appear", async () => {
    api.getPublicBusiness.mockResolvedValue({ name: "FLT Technologies", phone: "", whatsApp: "", email: "", city: "Santo Domingo Este" });
    render(wrap());

    await screen.findByTestId("recogida-punto-p1");
    await waitFor(() => expect(api.getPublicBusiness).toHaveBeenCalled());
    expect(screen.queryByTestId("recogida-otro-punto")).not.toBeInTheDocument();
    expect(screen.queryByTestId("recogida-otro-punto-whatsapp")).not.toBeInTheDocument();
  });

  it("touching the button chooses no point", async () => {
    render(wrap());
    const link = await screen.findByTestId("recogida-otro-punto-whatsapp");
    await waitFor(() => expect(screen.getByTestId("recogida-punto-p1").querySelector("input")).toBeChecked());

    link.addEventListener("click", (e) => e.preventDefault());
    await userEvent.click(link);

    expect(screen.getByTestId("recogida-punto-p1").querySelector("input")).toBeChecked();
    expect(screen.getByTestId("recogida-punto-p2").querySelector("input")).not.toBeChecked();
    expect(screen.getByTestId("recogida-punto-p3").querySelector("input")).not.toBeChecked();
    expect(api.getPickupHours).not.toHaveBeenCalledWith("p2");
    expect(screen.getByTestId("recogida-punto-p1").contains(link)).toBe(false);
  });
});

describe("StorePickupStep — «Ver en el mapa» (TIE-08)", () => {
  it("each point with a location has a link to Google Maps by coordinates that opens in a new tab, and the hint explains it", async () => {
    render(wrap());

    const link = await screen.findByTestId("recogida-punto-mapa-p1");
    expect(link).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=18.4861,-69.8312");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveTextContent("Ver en el mapa");
    expect(link).toHaveTextContent("(se abre en otra pestaña)");
    expect(screen.getByTestId("recogida-punto-mapa-p2")).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=18.5,-69.9");
    expect(screen.getByText("Mira dónde queda cada punto antes de elegirlo.")).toBeInTheDocument();
  });

  it("a point without a saved location has no «Ver en el mapa» but can still be chosen", async () => {
    render(wrap());

    await screen.findByTestId("recogida-punto-p3");
    expect(screen.queryByTestId("recogida-punto-mapa-p3")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("recogida-punto-p3").querySelector("input")!);
    await waitFor(() => expect(api.getPickupHours).toHaveBeenCalledWith("p3"));
  });

  it("the link is inside the point card but outside the radio's label, and touching it does not choose the point", async () => {
    render(wrap());
    const link = await screen.findByTestId("recogida-punto-mapa-p2");
    await waitFor(() => expect(screen.getByTestId("recogida-punto-p1").querySelector("input")).toBeChecked());

    expect(screen.getByTestId("recogida-punto-p2").contains(link)).toBe(false);
    expect(screen.getByTestId("recogida-punto-tarjeta-p2").contains(link)).toBe(true);
    link.addEventListener("click", (e) => e.preventDefault()); // jsdom no navega; el clic solo no debe elegir el punto
    await userEvent.click(link);

    expect(screen.getByTestId("recogida-punto-p1").querySelector("input")).toBeChecked();
    expect(screen.getByTestId("recogida-punto-p2").querySelector("input")).not.toBeChecked();
    expect(api.getPickupHours).not.toHaveBeenCalledWith("p2");
  });
});

describe("StorePickupStep — «Ver en el mapa» solo con números válidos (TIE-08)", () => {
  it("a point whose coordinates are missing, NaN-like or out of range never gets a link (no «undefined,undefined»)", async () => {
    api.getPublicPickupPoints.mockResolvedValue([
      { id: "q1", name: "Sin campos", address: "Calle 1" },
      { id: "q2", name: "Fuera de rango", address: "Calle 2", latitude: 120, longitude: -69.9 },
      { id: "q3", name: "Con ubicación", address: "Calle 3", latitude: 18.5, longitude: -69.9 },
    ]);
    render(wrap());

    await screen.findByTestId("recogida-punto-q3");
    expect(screen.getByTestId("recogida-punto-mapa-q3")).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=18.5,-69.9");
    expect(screen.queryByTestId("recogida-punto-mapa-q1")).not.toBeInTheDocument();
    expect(screen.queryByTestId("recogida-punto-mapa-q2")).not.toBeInTheDocument();
    expect(document.querySelectorAll("a[href*='undefined'], a[href*='NaN']")).toHaveLength(0);
  });
});
