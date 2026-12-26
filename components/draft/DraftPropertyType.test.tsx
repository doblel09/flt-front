import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PropertyType, PublicDraftDto, SlotsDto, VisitQuoteDto } from "@/lib/api/types";
import { BusinessProvider } from "@/lib/site/business";
import { DraftPage } from "./DraftPage";

const api = vi.hoisted(() => ({
  getDraft: vi.fn(), completeDraft: vi.fn(), getPublicBusiness: vi.fn(), getTransferAccounts: vi.fn(), getPickupHours: vi.fn(), quoteVisit: vi.fn(), findSlots: vi.fn(), holdSlot: vi.fn(),
}));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));
vi.mock("@/components/settings/StartPointMap", () => ({
  StartPointMap: ({ onChange }: { onChange: (a: number, b: number) => void }) => (
    <button type="button" data-testid="mapa-mover" onClick={() => onChange(18.5, -69.9)}>mover</button>
  ),
}));

const CODE = "k7Qx2mP9vR4tY8wA-secret-code";
const covered: VisitQuoteDto = { status: "Covered", distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null, reason: null, limit: null };
const DATES = ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05"];
const slots: SlotsDto = { status: "Covered", days: DATES.map((date, i) => ({ date, slots: i === 0 ? [{ start: "11:00", end: "12:00" }] : [] })) };

const repair = (propertyType: PropertyType | null | undefined, apartmentCount: number | null = null): PublicDraftDto => ({
  type: "Repair", expiresAt: "2026-12-27T15:00:00Z", requestedDate: "2026-12-23",
  repair: { brandName: "Kocom", model: "KCV-544", symptoms: ["NoRing"], description: null, photoCount: 0, apartmentCount },
  lines: null, pickupPoint: null, ...(propertyType === undefined ? {} : { propertyType }),
});
const installation = (propertyType: PropertyType | null): PublicDraftDto => ({
  type: "Installation", expiresAt: "2026-12-27T15:00:00Z", requestedDate: "2026-12-23", repair: null, pickupPoint: null, propertyType,
  lines: [{ productId: "e1", name: "Videoportero de prueba", quantity: 2, unitPrice: 6500, available: true }],
});
const electronics = (): PublicDraftDto => ({
  type: "Electronics", expiresAt: "2026-12-27T15:00:00Z", requestedDate: null, repair: null, propertyType: null,
  lines: [{ productId: "t1", name: "Laptop de prueba", quantity: 1, unitPrice: 32000, available: true }],
  pickupPoint: { id: "p1", name: "Punto de prueba", address: "Calle 1" },
});

async function open(d: PublicDraftDto) {
  api.getDraft.mockResolvedValue(d);
  render(<BusinessProvider><DraftPage code={CODE} /></BusinessProvider>);
  await userEvent.type(await screen.findByTestId("completar-nombre"), "Ana Pérez");
  await userEvent.type(screen.getByTestId("completar-celular"), "8095550100");
}

async function finish() {
  await userEvent.type(screen.getByTestId("ubicacion-direccion"), "Calle Uno 12");
  await userEvent.type(screen.getByTestId("ubicacion-ciudad"), "Santo Domingo Este");
  await userEvent.click(await screen.findByTestId("mapa-mover"));
  await userEvent.click(screen.getByTestId("ubicacion-continuar"));
  await screen.findByTestId("cita-calendario");
  await userEvent.click(screen.getByTestId("cita-hora-11:00"));
  await userEvent.click(screen.getByTestId("completar-terminos"));
  await userEvent.click(screen.getByTestId("cita-continuar"));
}

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  window.sessionStorage.clear();
  window.scrollTo = vi.fn();
  api.getPublicBusiness.mockResolvedValue({ name: "FLT", phone: "809-555-0100", whatsApp: "+1 809 555 0101", email: null, city: "Santo Domingo Este" });
  api.getTransferAccounts.mockResolvedValue({ accounts: [] });
  api.quoteVisit.mockResolvedValue(covered);
  api.findSlots.mockResolvedValue(slots);
  api.holdSlot.mockImplementation(async (_a: number, _b: number, date: string, start: string) => ({ id: "h1", date, start, end: "12:00", expiresAt: "2026-12-26T15:10:00Z" }));
  api.completeDraft.mockResolvedValue({ orderId: "o1", number: "0007", status: "Pending", trackingCode: "trk", total: 1420 });
});

describe("Completar — tipo de inmueble del chat (028.8)", () => {
  it("repair with Edificio and 24: Edificio is checked, «Del chat» on the selector, and the count is prefilled with its own tag", async () => {
    await open(repair("Building", 24));
    expect(screen.getByTestId("completar-inmueble-Building")).toBeChecked();
    expect(screen.getByTestId("completar-tipo-campo")).toBeInTheDocument();
    expect(screen.getByTestId("completar-tipo-chat")).toHaveTextContent("Del chat");
    expect(screen.getByTestId("completar-apartamentos")).toHaveValue(24);
    expect(screen.getByTestId("completar-apartamentos-chat")).toHaveTextContent("Del chat");
    expect(screen.getByTestId("completar-tipo-Edificio")).toBeInTheDocument();
    expect(screen.getByTestId("completar-tipo-Casa")).toBeInTheDocument();
    expect(screen.getByTestId("completar-tipo-Apartamento")).toBeInTheDocument();
  });

  it("puts the selector inside «¿Dónde es la visita?», after Ciudad and before Referencias", async () => {
    await open(repair("Building", 24));
    const city = screen.getByTestId("ubicacion-ciudad");
    const selector = screen.getByTestId("completar-tipo-campo");
    const count = screen.getByTestId("completar-apartamentos-campo");
    const references = screen.getByTestId("ubicacion-referencias");
    const follows = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(city, selector)).toBe(true);
    expect(follows(selector, count)).toBe(true);
    expect(follows(count, references)).toBe(true);
  });

  it("repair with Casa: Casa is checked with the tag and there is no count field", async () => {
    await open(repair("House"));
    expect(screen.getByTestId("completar-inmueble-House")).toBeChecked();
    expect(screen.getByTestId("completar-tipo-chat")).toBeInTheDocument();
    expect(screen.queryByTestId("completar-apartamentos")).not.toBeInTheDocument();
  });

  it("installation with Apartamento: preselected with the tag", async () => {
    await open(installation("Apartment"));
    expect(screen.getByTestId("completar-inmueble-Apartment")).toBeChecked();
    expect(screen.getByTestId("completar-tipo-chat")).toHaveTextContent("Del chat");
  });

  it("without a type from the chat: nothing checked and no tag (as before)", async () => {
    await open(repair(null));
    expect(screen.getByTestId("completar-tipo-campo")).toBeInTheDocument();
    for (const t of ["House", "Apartment", "Building"]) expect(screen.getByTestId(`completar-inmueble-${t}`)).not.toBeChecked();
    expect(screen.queryByTestId("completar-tipo-chat")).not.toBeInTheDocument();
  });

  it("electronics has no property selector", async () => {
    api.getPickupHours.mockResolvedValue({ pointId: "p1", days: [{ date: "2026-12-23", slots: [{ start: "10:00", end: "11:00" }] }] });
    await open(electronics());
    expect(screen.queryByTestId("completar-tipo-campo")).not.toBeInTheDocument();
  });

  it("changing the type removes the selector's «Del chat» tag", async () => {
    await open(repair("Building", 24));
    await userEvent.click(screen.getByTestId("completar-inmueble-House"));
    expect(screen.queryByTestId("completar-tipo-chat")).not.toBeInTheDocument();
    expect(screen.getByTestId("completar-inmueble-House")).toBeChecked();
    expect(screen.queryByTestId("completar-apartamentos")).not.toBeInTheDocument();
  });

  it("keeps the count when going Edificio → Casa → Edificio", async () => {
    await open(repair("Building", 24));
    await userEvent.clear(screen.getByTestId("completar-apartamentos"));
    await userEvent.type(screen.getByTestId("completar-apartamentos"), "40");
    await userEvent.click(screen.getByTestId("completar-inmueble-Apartment"));
    expect(screen.queryByTestId("completar-apartamentos")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("completar-inmueble-Building"));
    expect(screen.getByTestId("completar-apartamentos")).toHaveValue(40);
  });

  it("sends the type from the chat and the count when it stays Edificio", async () => {
    await open(repair("Building", 24));
    await finish();
    await waitFor(() => expect(api.completeDraft).toHaveBeenCalledTimes(1));
    expect(api.completeDraft.mock.calls[0][1]).toMatchObject({ propertyType: "Building", apartmentCount: 24 });
  });

  it("omits apartmentCount when the final type is not Edificio, even if it was kept in memory", async () => {
    await open(repair("Building", 24));
    await userEvent.click(screen.getByTestId("completar-inmueble-House"));
    await finish();
    await waitFor(() => expect(api.completeDraft).toHaveBeenCalledTimes(1));
    const body = api.completeDraft.mock.calls[0][1] as Record<string, unknown>;
    expect(body.propertyType).toBe("House");
    expect(body).not.toHaveProperty("apartmentCount");
  });
});
