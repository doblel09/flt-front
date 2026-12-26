import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { DraftCompletedDto, PickupHoursDto, PublicDraftDto, SlotsDto, VisitQuoteDto } from "@/lib/api/types";
import { BusinessProvider } from "@/lib/site/business";
import { DraftPage } from "./DraftPage";

const api = vi.hoisted(() => ({
  getDraft: vi.fn(), completeDraft: vi.fn(), getPublicBusiness: vi.fn(), getTransferAccounts: vi.fn(),
  getPickupHours: vi.fn(), quoteVisit: vi.fn(), findSlots: vi.fn(), holdSlot: vi.fn(),
}));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

vi.mock("@/components/settings/StartPointMap", () => ({
  StartPointMap: ({ onChange, testIdPrefix }: { onChange: (a: number, b: number) => void; testIdPrefix?: string }) => (
    <div data-testid={testIdPrefix}>
      <button type="button" data-testid="mapa-mover" onClick={() => onChange(18.5, -69.9)}>mover</button>
      <button type="button" data-testid="mapa-mover-lejos" onClick={() => onChange(18.9, -70.4)}>mover lejos</button>
    </div>
  ),
}));

const CODE = "k7Qx2mP9vR4tY8wA-secret-code";

const covered: VisitQuoteDto = { status: "Covered", distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null, reason: null, limit: null };
const equipmentQuote: VisitQuoteDto = { ...covered, baseFee: 0, distanceFee: 0, total: 0 };
const outOfZone: VisitQuoteDto = { ...covered, status: "OutOfZone", distanceKm: 22.3, baseFee: 0, distanceFee: 0, total: 0, whatsApp: "+1 809 555 0101" };

const DATES = ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"];
const slot = (start: string) => ({ start, end: `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00` });
const slots = (withHours: Record<string, string[]>): SlotsDto => ({ status: "Covered", days: DATES.map((date) => ({ date, slots: (withHours[date] ?? []).map(slot) })) });
const hold = (date: string, start: string) => ({ id: "h1", date, start, end: slot(start).end, expiresAt: "2026-12-22T15:10:00Z" });

const repairDraft = (change: Partial<PublicDraftDto> = {}): PublicDraftDto => ({
  type: "Repair", expiresAt: "2026-12-23T15:00:00Z", requestedDate: "2026-12-23",
  repair: { brandName: "Kocom", model: "KCV-544", symptoms: ["NoRing"], description: null, photoCount: 2 }, lines: null, pickupPoint: null, ...change,
});
const installDraft = (change: Partial<PublicDraftDto> = {}): PublicDraftDto => ({
  type: "Installation", expiresAt: "2026-12-23T15:00:00Z", requestedDate: "2026-12-24", repair: null,
  lines: [
    { productId: "e1", name: "Videoportero para casa", quantity: 2, unitPrice: 13000, available: true },
    { productId: "e2", name: "Control de acceso", quantity: 1, unitPrice: 4500, available: true },
  ], pickupPoint: null, ...change,
});
const electronicsDraft = (change: Partial<PublicDraftDto> = {}): PublicDraftDto => ({
  type: "Electronics", expiresAt: "2026-12-23T15:00:00Z", requestedDate: "2026-12-24", repair: null,
  lines: [{ productId: "t1", name: "Laptop de prueba", quantity: 1, unitPrice: 32000, available: true }],
  pickupPoint: { id: "p1", name: "Punto Centro", address: "Calle 1, Santo Domingo Este" }, ...change,
});

const pickupHours = (): PickupHoursDto => ({
  pointId: "p1",
  days: [
    { date: "2026-12-23", slots: [{ start: "10:00", end: "11:00" }] },
    { date: "2026-12-24", slots: [{ start: "10:00", end: "11:00" }, { start: "15:00", end: "16:00" }] },
    { date: "2026-12-25", slots: [] },
  ],
});

const completed = (change: Partial<DraftCompletedDto> = {}): DraftCompletedDto => ({ orderId: "o1", number: "0007", status: "Pending", trackingCode: "trk-123", total: 1420, ...change });

const render_ = () => render(<BusinessProvider><DraftPage code={CODE} /></BusinessProvider>);

async function fillContact() {
  await userEvent.type(await screen.findByTestId("completar-nombre"), "Ana Pérez");
  await userEvent.type(screen.getByTestId("completar-celular"), "8095550100");
  await userEvent.type(screen.getByTestId("completar-correo"), "ana@correo.com");
}

async function fillLocation() {
  await userEvent.type(screen.getByTestId("ubicacion-direccion"), "Calle Uno 12, apto 3");
  await userEvent.type(screen.getByTestId("ubicacion-ciudad"), "Santo Domingo Este");
  await userEvent.click(await screen.findByTestId("mapa-mover"));
}

/** Paso 1 completo de una reparación o instalación y «Continuar». */
async function goToStep2(options: { property?: boolean } = { property: true }) {
  await fillContact();
  if (options.property) await userEvent.click(screen.getByTestId("completar-inmueble-House"));
  await fillLocation();
  await userEvent.click(screen.getByTestId("ubicacion-continuar"));
  await screen.findByTestId("cita-calendario");
}

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.scrollTo = vi.fn();
  api.getPublicBusiness.mockResolvedValue({ name: "FLT Technologies", phone: "809-555-0100", whatsApp: "+1 809 555 0101", email: "ventas@flt.example", city: "Santo Domingo Este" });
  api.getTransferAccounts.mockResolvedValue({ accounts: [] });
  api.quoteVisit.mockResolvedValue(covered);
  api.findSlots.mockResolvedValue(slots({ "2026-12-23": ["08:00", "11:00", "14:00"], "2026-12-24": ["09:00"] }));
  api.holdSlot.mockImplementation(async (_lat: number, _lon: number, date: string, start: string) => hold(date, start));
  api.getPickupHours.mockResolvedValue(pickupHours());
});
afterEach(() => vi.restoreAllMocks());

describe("DraftPage — abrir el enlace (BOR-04, BOR-06)", () => {
  it("shows «Abriendo tu orden…» while it loads and reads the draft with the code from the route", async () => {
    api.getDraft.mockReturnValue(new Promise(() => {}));
    render_();

    expect(screen.getByTestId("completar-cargando")).toHaveTextContent("Abriendo tu orden…");
    expect(api.getDraft).toHaveBeenCalledWith(CODE);
  });

  it("an invalid link shows the single notice, with «Pedir un enlace nuevo» by WhatsApp and a prefilled message", async () => {
    api.getDraft.mockRejectedValue(new ApiError("ENLACE_NO_VALIDO", "Este enlace ya no funciona."));
    render_();

    const notice = await screen.findByTestId("completar-invalido");
    expect(notice).toHaveTextContent("Este enlace ya no funciona");
    expect(notice).toHaveTextContent("El enlace venció, ya se usó o no es correcto.");
    expect(notice).toHaveTextContent("Escríbenos por WhatsApp y te ayudamos con un enlace nuevo.");
    const link = await screen.findByTestId("completar-nuevo-enlace");
    expect(link).toHaveTextContent("Pedir un enlace nuevo");
    expect(link).toHaveAttribute("href", `https://wa.me/18095550101?text=${encodeURIComponent("Hola, mi enlace para completar la orden ya no funciona. ¿Me ayudan?")}`);
    expect(screen.getByTestId("completar-inicio")).toHaveAttribute("href", "/");
    expect(screen.queryByTestId("completar-resumen")).not.toBeInTheDocument();
  });

  it("without a WhatsApp number in the business settings it does not invent a link", async () => {
    api.getDraft.mockRejectedValue(new ApiError("ENLACE_NO_VALIDO", "x"));
    api.getPublicBusiness.mockResolvedValue({ name: "FLT", phone: null, whatsApp: null, email: null, city: null });
    render_();

    expect(await screen.findByTestId("completar-sin-whatsapp")).toBeInTheDocument();
    expect(screen.queryByTestId("completar-nuevo-enlace")).not.toBeInTheDocument();
  });

  it("a network error is not the invalid-link notice: it offers «Reintentar» and reopens", async () => {
    api.getDraft.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio.")).mockResolvedValueOnce(repairDraft());
    render_();

    expect(await screen.findByTestId("completar-error")).toHaveTextContent("No hay conexión con el servicio.");
    expect(screen.queryByTestId("completar-invalido")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("completar-reintentar"));

    expect(await screen.findByTestId("completar-resumen")).toBeInTheDocument();
    expect(api.getDraft).toHaveBeenCalledTimes(2);
  });

  it("never stores the code: it is only in the route and in the calls to the API", async () => {
    api.getDraft.mockResolvedValue(repairDraft());
    api.completeDraft.mockResolvedValue(completed());
    render_();
    await goToStep2();
    await userEvent.click(await screen.findByTestId("cita-hora-08:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));
    await userEvent.click(screen.getByTestId("cita-continuar"));
    await screen.findByTestId("completar-listo");

    const stored = JSON.stringify({ ...window.localStorage }) + JSON.stringify({ ...window.sessionStorage });
    expect(stored).not.toContain(CODE);
  });
});

describe("DraftPage — reparación", () => {
  beforeEach(() => api.getDraft.mockResolvedValue(repairDraft()));

  it("shows the prepared request without personal data or a visit price, and the private-link notice (BOR-04)", async () => {
    render_();

    expect(await screen.findByRole("heading", { name: "Completa tu orden" })).toBeInTheDocument();
    expect(screen.getByText("Ya armamos lo que pediste en el chat. Solo faltan tus datos.")).toBeInTheDocument();
    expect(screen.getByTestId("completar-paso")).toHaveTextContent("Paso 1 de 2");
    expect(screen.getByTestId("completar-insignia")).toHaveTextContent("Preparado en el chat");
    expect(screen.getByTestId("completar-resumen-servicio")).toHaveTextContent("Evaluación de intercomunicador");
    expect(screen.getByTestId("completar-resumen-equipo")).toHaveTextContent("Kocom · KCV-544");
    expect(screen.getByTestId("completar-resumen-sintomas")).toHaveTextContent("No suena al tocar el timbre");
    expect(screen.getByTestId("completar-resumen-fotos")).toHaveTextContent("2 fotos del chat");
    expect(screen.getByTestId("completar-resumen-dia")).toHaveTextContent("Día elegido en el chat");
    expect(screen.getByTestId("completar-resumen-dia")).toHaveTextContent("Miércoles 23");
    expect(screen.getByTestId("completar-resumen-dia")).toHaveTextContent("Aquí eliges la hora.");
    expect(screen.getByTestId("completar-resumen-costo")).toHaveTextContent("Se calcula con tu dirección");
    expect(screen.getByTestId("completar-resumen-vence")).toHaveTextContent("Este enlace es privado y vence en 24 horas.");
    expect(screen.getByRole("heading", { name: "Tus datos" })).toBeInTheDocument();
    expect(screen.getByTestId("completar-nombre")).toBeInTheDocument();
    expect(screen.getByTestId("completar-correo-ayuda")).toHaveTextContent("Recomendado");
    expect(screen.getByTestId("ubicacion-mi-ubicacion")).toHaveTextContent("Usar mi ubicación actual");
  });

  it("without a chat day the summary does not mention one", async () => {
    api.getDraft.mockResolvedValue(repairDraft({ requestedDate: null }));
    render_();

    await screen.findByTestId("completar-resumen");
    expect(screen.queryByTestId("completar-resumen-dia")).not.toBeInTheDocument();
  });

  it("explains what is missing and calculates nothing until everything is right", async () => {
    render_();
    await screen.findByTestId("completar-resumen");

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(screen.getByTestId("completar-nombre-error")).toHaveTextContent("Escribe tu nombre");
    expect(screen.getByTestId("completar-celular-error")).toHaveTextContent("celular dominicano");
    expect(screen.getByTestId("completar-inmueble-error")).toHaveTextContent("Elige dónde está instalado");
    expect(screen.getByTestId("ubicacion-direccion-error")).toBeInTheDocument();
    expect(api.quoteVisit).not.toHaveBeenCalled();
  });

  it("step 2 opens on the chat day, shows the charge and sends the order with what was typed (BOR-04, BOR-05)", async () => {
    api.completeDraft.mockResolvedValue(completed());
    render_();
    await screen.findByTestId("completar-resumen");

    await goToStep2();

    expect(screen.getByTestId("completar-paso")).toHaveTextContent("Paso 2 de 2");
    expect(screen.getByTestId("cita-horas-titulo")).toHaveTextContent("Horas para el miércoles 23");
    expect(screen.getByTestId("cita-dia-2026-12-23")).toHaveAttribute("data-chat-day", "true");
    expect(screen.getByTestId("cita-cobro-total")).toHaveTextContent("RD$1,420");
    expect(api.quoteVisit).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));
    expect(screen.getByTestId("cita-continuar")).toHaveTextContent("Enviar solicitud");
    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(await screen.findByTestId("completar-listo")).toHaveTextContent("Tu orden fue creada");
    expect(api.completeDraft).toHaveBeenCalledTimes(1);
    expect(api.completeDraft).toHaveBeenCalledWith(CODE, {
      name: "Ana Pérez", phone: "8095550100", email: "ana@correo.com", paymentMethod: "Cash", acceptedTerms: true, propertyType: "House",
      address: "Calle Uno 12, apto 3", city: "Santo Domingo Este", reference: null, latitude: 18.5, longitude: -69.9, holdId: "h1",
    });
  });

  it("the success screen shows the order, the private link with «Copiar enlace» and says the chat link no longer works", async () => {
    api.completeDraft.mockResolvedValue(completed({ trackingCode: "trk-777", number: "1042" }));
    render_();
    await screen.findByTestId("completar-resumen");
    await goToStep2();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));
    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(await screen.findByTestId("completar-orden")).toHaveTextContent("Orden 1042");
    expect(screen.getByTestId("completar-listo")).toHaveTextContent("Tu cita está pendiente. Te escribiremos cuando la aprobemos.");
    expect(screen.getByTestId("completar-listo-contacto")).toHaveTextContent("ana@correo.com");
    expect(screen.getByTestId("completar-listo-total")).toHaveTextContent("RD$1,420");
    expect(screen.getByTestId("completar-listo-enlace-url")).toHaveTextContent(`${window.location.origin}/mi-orden/trk-777`);
    expect(screen.getByTestId("completar-listo-copiar")).toHaveTextContent("Copiar enlace");
    expect(screen.getByTestId("completar-ver-orden")).toHaveAttribute("href", "/mi-orden/trk-777");
    expect(screen.getByTestId("completar-enlace-usado")).toHaveTextContent("El enlace del chat ya no se puede usar.");
  });

  it("without accepting the terms it does not send", async () => {
    render_();
    await screen.findByTestId("completar-resumen");
    await goToStep2();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));

    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(screen.getByTestId("completar-terminos-error")).toBeInTheDocument();
    expect(api.completeDraft).not.toHaveBeenCalled();
  });

  it("more than 15 km: offers WhatsApp, does not create the order and does not go to step 2 (BOR-04)", async () => {
    api.quoteVisit.mockResolvedValue(outOfZone);
    render_();
    await screen.findByTestId("completar-resumen");
    await fillContact();
    await userEvent.click(screen.getByTestId("completar-inmueble-House"));
    await fillLocation();

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(await screen.findByTestId("ubicacion-fuera-de-zona")).toHaveTextContent("Estás a más de 15 km");
    expect(screen.getByTestId("ubicacion-whatsapp")).toBeInTheDocument();
    expect(screen.getByTestId("completar-paso")).toHaveTextContent("Paso 1 de 2");
    expect(api.completeDraft).not.toHaveBeenCalled();
  });

  it("the hour was taken: says so, reloads the free hours, drops the lost hold and keeps what was typed", async () => {
    api.completeDraft.mockRejectedValue(new ApiError("HORA_NO_DISPONIBLE", "Esa hora ya no está disponible.", undefined, { days: [] }));
    render_();
    await screen.findByTestId("completar-resumen");
    await goToStep2();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));

    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(await screen.findByTestId("completar-hora-ocupada")).toHaveTextContent("Esa hora ya no está disponible. Elige otra.");
    expect(screen.getByTestId("completar-hora-ocupada")).toHaveTextContent("Actualizamos las horas libres.");
    await waitFor(() => expect(api.findSlots).toHaveBeenCalledTimes(2));
    expect(await screen.findByTestId("cita-calendario")).toBeInTheDocument();
    expect(screen.getByTestId("cita-continuar")).toBeDisabled();
    expect(screen.getByTestId("completar-terminos")).toBeChecked();

    await userEvent.click(screen.getByTestId("cita-cambiar-ubicacion"));
    expect(screen.getByTestId("completar-nombre")).toHaveValue("Ana Pérez");
    expect(screen.getByTestId("ubicacion-direccion")).toHaveValue("Calle Uno 12, apto 3");
  });

  it("a double click on «Enviar» sends once", async () => {
    let resolve: (value: DraftCompletedDto) => void = () => {};
    api.completeDraft.mockReturnValue(new Promise<DraftCompletedDto>((r) => { resolve = r; }));
    render_();
    await screen.findByTestId("completar-resumen");
    await goToStep2();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));

    await userEvent.dblClick(screen.getByTestId("cita-continuar"));
    resolve(completed());

    expect(await screen.findByTestId("completar-listo")).toBeInTheDocument();
    expect(api.completeDraft).toHaveBeenCalledTimes(1);
  });

  it("a network error keeps everything and «Reintentar» sends again (BOR-05: the second send returns the same order)", async () => {
    api.completeDraft.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio.")).mockResolvedValueOnce(completed());
    render_();
    await screen.findByTestId("completar-resumen");
    await goToStep2();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));
    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(await screen.findByTestId("completar-error")).toHaveTextContent("No hay conexión con el servicio.");
    await userEvent.click(screen.getByTestId("completar-reintentar"));

    expect(await screen.findByTestId("completar-listo")).toBeInTheDocument();
    expect(api.completeDraft).toHaveBeenCalledTimes(2);
    expect(api.completeDraft.mock.calls[1][1]).toEqual(api.completeDraft.mock.calls[0][1]);
  });

  it("server-side «fuera de cobertura» explains it and takes the customer back to the location", async () => {
    api.completeDraft.mockRejectedValue(new ApiError("FUERA_DE_COBERTURA", "Esa dirección queda fuera de la zona de visitas."));
    render_();
    await screen.findByTestId("completar-resumen");
    await goToStep2();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));
    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(await screen.findByTestId("completar-error")).toHaveTextContent("Esa dirección queda fuera de la zona de visitas.");
    await userEvent.click(screen.getByTestId("completar-corregir-ubicacion"));

    expect(screen.getByTestId("completar-paso")).toHaveTextContent("Paso 1 de 2");
    expect(screen.getByTestId("ubicacion-direccion")).toHaveValue("Calle Uno 12, apto 3");
  });

  it("a link that stopped working while the customer typed shows the single notice", async () => {
    api.completeDraft.mockRejectedValue(new ApiError("ENLACE_NO_VALIDO", "Este enlace ya no funciona."));
    render_();
    await screen.findByTestId("completar-resumen");
    await goToStep2();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));
    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(await screen.findByTestId("completar-invalido")).toBeInTheDocument();
  });

  it("«Volver» in step 2 goes back to step 1 with the data", async () => {
    render_();
    await screen.findByTestId("completar-resumen");
    await goToStep2();

    await userEvent.click(screen.getByTestId("completar-volver"));

    expect(screen.getByTestId("completar-paso")).toHaveTextContent("Paso 1 de 2");
    expect(screen.getByTestId("completar-nombre")).toHaveValue("Ana Pérez");
    expect(screen.getByTestId("ubicacion-ciudad")).toHaveValue("Santo Domingo Este");
  });
});

describe("DraftPage — instalación", () => {
  beforeEach(() => api.getDraft.mockResolvedValue(installDraft()));

  it("shows the equipment with today's price, the total and «Instalación incluida» (no property type, no visit price)", async () => {
    render_();

    expect(await screen.findByTestId("completar-resumen")).toHaveTextContent("Tu pedido");
    expect(screen.getByTestId("completar-linea-e1")).toHaveTextContent("Videoportero para casa");
    expect(screen.getByTestId("completar-linea-e1")).toHaveTextContent("2 × RD$13,000");
    expect(screen.getByTestId("completar-resumen-total")).toHaveTextContent("RD$30,500");
    expect(screen.getByTestId("completar-resumen-instalacion")).toHaveTextContent("Incluida");
    expect(screen.getByTestId("completar-resumen-pago-inicial")).toHaveTextContent("Después de aprobar el proyecto acordamos contigo un pago inicial. El resto se paga contra entrega.");
    expect(screen.getByTestId("completar-resumen-dia")).toHaveTextContent("Jueves 24");
    expect(screen.queryByTestId("completar-inmueble-House")).not.toBeInTheDocument();
  });

  it("quotes as equipment (no distance fee), asks the hours with the items, and sends the order without a property type", async () => {
    api.quoteVisit.mockResolvedValue(equipmentQuote);
    api.completeDraft.mockResolvedValue(completed({ total: 30500 }));
    render_();
    await screen.findByTestId("completar-resumen");

    await goToStep2({ property: false });

    expect(api.quoteVisit).toHaveBeenCalledWith(18.5, -69.9, "Equipment");
    expect(api.findSlots).toHaveBeenCalledWith(18.5, -69.9, [{ productId: "e1", quantity: 2 }, { productId: "e2", quantity: 1 }]);
    expect(screen.queryByTestId("cita-cobro")).not.toBeInTheDocument();
    expect(screen.getByTestId("cita-dia-2026-12-24")).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByTestId("cita-hora-09:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));
    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(await screen.findByTestId("completar-listo")).toBeInTheDocument();
    const body = api.completeDraft.mock.calls[0][1];
    expect(body).toMatchObject({ name: "Ana Pérez", holdId: "h1", address: "Calle Uno 12, apto 3", acceptedTerms: true });
    expect(body).not.toHaveProperty("propertyType");
  });

  it("a day with no hours warns «El día que elegiste en el chat ya no tiene horas» and shows the other days", async () => {
    api.quoteVisit.mockResolvedValue(equipmentQuote);
    api.findSlots.mockResolvedValue(slots({ "2026-12-23": ["08:00"], "2026-12-26": ["10:00"] }));
    render_();
    await screen.findByTestId("completar-resumen");

    await goToStep2({ property: false });

    expect(screen.getByTestId("cita-dia-chat-sin-horas")).toHaveTextContent("El día que elegiste en el chat ya no tiene horas");
    expect(screen.getByTestId("cita-dia-2026-12-23")).toBeEnabled();
  });
});

describe("DraftPage — electrónicos", () => {
  beforeEach(() => api.getDraft.mockResolvedValue(electronicsDraft()));

  it("step 1 confirms the pickup point (no location, no distance) and offers WhatsApp for another one", async () => {
    render_();

    expect(await screen.findByTestId("completar-resumen")).toHaveTextContent("Tu orden");
    expect(screen.getByTestId("completar-linea-t1")).toHaveTextContent("Laptop de prueba");
    expect(screen.getByTestId("completar-resumen-total")).toHaveTextContent("RD$32,000");
    expect(screen.getByTestId("completar-punto")).toHaveTextContent("Punto Centro");
    expect(screen.getByTestId("completar-punto")).toHaveTextContent("Calle 1, Santo Domingo Este");
    expect(screen.queryByTestId("ubicacion-direccion")).not.toBeInTheDocument();
    expect(await screen.findByTestId("completar-otro-punto-whatsapp")).toHaveAttribute("href", expect.stringContaining("wa.me/18095550101"));
    expect(api.quoteVisit).not.toHaveBeenCalled();
  });

  it("step 2 opens on the chat day, shows the total and sends date and hour (BOR-11)", async () => {
    api.completeDraft.mockResolvedValue(completed({ total: 32000 }));
    render_();
    await screen.findByTestId("completar-resumen");
    await fillContact();
    await userEvent.click(screen.getByTestId("completar-continuar"));

    expect(await screen.findByRole("heading", { name: "Elige día y hora" })).toBeInTheDocument();
    expect(screen.getByTestId("completar-paso")).toHaveTextContent("Paso 2 de 2");
    expect(screen.getByText("Recoges en Punto Centro, Calle 1, Santo Domingo Este.")).toBeInTheDocument();
    expect(await screen.findByTestId("completar-dia-2026-12-24")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("completar-leyenda-dia-chat")).toBeInTheDocument();
    expect(screen.getByTestId("completar-total")).toHaveTextContent("RD$32,000");
    expect(screen.getByTestId("completar-plazo")).toHaveTextContent("48 horas");

    await userEvent.click(screen.getByTestId("completar-hora-15:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));
    await userEvent.click(screen.getByTestId("completar-enviar"));

    expect(await screen.findByTestId("completar-listo")).toHaveTextContent("Tu recogida está pendiente. Te escribiremos cuando la aprobemos.");
    expect(screen.getByTestId("completar-listo-total")).toHaveTextContent("Pagas en efectivo al recoger: RD$32,000");
    expect(api.completeDraft).toHaveBeenCalledWith(CODE, { name: "Ana Pérez", phone: "8095550100", email: "ana@correo.com", paymentMethod: "Cash", acceptedTerms: true, date: "2026-12-24", start: "15:00" });
    expect(api.getPickupHours).toHaveBeenCalledWith("p1");
  });

  it("the chat day has no hours: warns, picks no day and keeps «Enviar» blocked until an hour is chosen", async () => {
    api.getDraft.mockResolvedValue(electronicsDraft({ requestedDate: "2026-12-25" }));
    render_();
    await screen.findByTestId("completar-resumen");
    await fillContact();
    await userEvent.click(screen.getByTestId("completar-continuar"));

    expect(await screen.findByTestId("completar-dia-chat-sin-horas")).toHaveTextContent("El día que elegiste en el chat ya no tiene horas");
    expect(screen.getByTestId("completar-dia-2026-12-23")).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("completar-dia-2026-12-25")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("completar-terminos"));
    await userEvent.click(screen.getByTestId("completar-enviar"));
    expect(screen.getByTestId("completar-error-hora")).toBeInTheDocument();
    expect(api.completeDraft).not.toHaveBeenCalled();
  });

  it("the last unit was sold: says «agotado», marks the line, offers WhatsApp and blocks the order (BOR-04)", async () => {
    api.completeDraft.mockRejectedValue(new ApiError("EXISTENCIA_INSUFICIENTE", "No hay existencia suficiente. Laptop de prueba: agotado.", undefined, { lines: [{ productId: "t1", name: "Laptop de prueba", available: 0 }] }));
    render_();
    await screen.findByTestId("completar-resumen");
    await fillContact();
    await userEvent.click(screen.getByTestId("completar-continuar"));
    await userEvent.click(await screen.findByTestId("completar-hora-10:00"));
    await userEvent.click(screen.getByTestId("completar-terminos"));
    await userEvent.click(screen.getByTestId("completar-enviar"));

    expect(await screen.findByTestId("completar-error")).toHaveTextContent("No hay existencia suficiente. Laptop de prueba: agotado.");
    expect(screen.getByTestId("completar-error")).toHaveTextContent("Otra persona se llevó la última unidad. No se creó tu orden.");
    expect(screen.getByTestId("completar-agotado-t1")).toHaveTextContent("Laptop de prueba × 1");
    expect(screen.getByTestId("completar-agotado-t1")).toHaveTextContent("Agotado");
    expect(screen.getByTestId("completar-agotado-whatsapp")).toHaveAttribute("href", expect.stringContaining("wa.me/18095550101"));
    expect(screen.getByTestId("completar-enviar")).toBeDisabled();
  });

  it("a product that is no longer sold is shown as «Agotado» from the start and blocks sending", async () => {
    api.getDraft.mockResolvedValue(electronicsDraft({ lines: [{ productId: "t1", name: "Laptop de prueba", quantity: 1, unitPrice: null, available: false }] }));
    render_();
    await screen.findByTestId("completar-resumen");
    await fillContact();
    await userEvent.click(screen.getByTestId("completar-continuar"));

    expect(await screen.findByTestId("completar-agotado-t1")).toBeInTheDocument();
    expect(screen.getByTestId("completar-enviar")).toBeDisabled();
  });

  it("offers transfer only when the business has active accounts", async () => {
    api.getTransferAccounts.mockResolvedValue({ accounts: [{ bank: "Banco Uno", holder: "FLT", number: "000123" }] });
    render_();
    await screen.findByTestId("completar-resumen");
    await fillContact();
    await userEvent.click(screen.getByTestId("completar-continuar"));

    expect(await screen.findByTestId("completar-pago-Transfer")).toBeInTheDocument();
  });

  it("without accounts only cash is offered", async () => {
    render_();
    await screen.findByTestId("completar-resumen");
    await fillContact();
    await userEvent.click(screen.getByTestId("completar-continuar"));

    await screen.findByTestId("completar-pago-Cash");
    expect(screen.queryByTestId("completar-pago-Transfer")).not.toBeInTheDocument();
  });
});
