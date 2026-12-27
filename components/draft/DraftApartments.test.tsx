import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { PublicDraftDto, SlotsDto, VisitQuoteDto } from "@/lib/api/types";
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

const draft = (apartmentCount?: number | null): PublicDraftDto => ({
  type: "Repair", expiresAt: "2026-12-27T15:00:00Z", requestedDate: "2026-12-23",
  repair: { brandName: "Kocom", model: "KCV-544", symptoms: ["NoRing"], description: null, photoCount: 0, ...(apartmentCount === undefined ? {} : { apartmentCount }) },
  lines: null, pickupPoint: null,
});

async function openStep1(d: PublicDraftDto) {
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

describe("Completar — cantidad de apartamentos (CAP-05, CAP-06, CAP-07)", () => {
  it("shows the field only with Edificio, prefilled from the chat with the «Del chat» tag", async () => {
    await openStep1(draft(24));
    expect(screen.queryByTestId("completar-apartamentos")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("completar-inmueble-Building"));
    const field = screen.getByTestId("completar-apartamentos");
    expect(field).toHaveValue(24);
    expect(screen.getByLabelText(/Cantidad de apartamentos/)).toBe(field);
    expect(screen.getByTestId("completar-apartamentos-chat")).toHaveTextContent("Del chat");
    expect(screen.getByTestId("completar-apartamentos-ayuda")).toHaveTextContent("Opcional. Nos ayuda a preparar la visita.");
    expect(field).toHaveAttribute("placeholder", "Ejemplo: 24");

    await userEvent.click(screen.getByTestId("completar-inmueble-House"));
    expect(screen.queryByTestId("completar-apartamentos")).not.toBeInTheDocument();
  });

  it("without a number from the chat: empty field and no «Del chat» tag", async () => {
    await openStep1(draft(null));
    await userEvent.click(screen.getByTestId("completar-inmueble-Building"));
    expect(screen.getByTestId("completar-apartamentos")).toHaveValue(null);
    expect(screen.queryByTestId("completar-apartamentos-chat")).not.toBeInTheDocument();
  });

  it("blocks 0 and 1000 with «Escribe un número entre 1 y 999.» and goes on when valid", async () => {
    await openStep1(draft(24));
    await userEvent.click(screen.getByTestId("completar-inmueble-Building"));
    const field = screen.getByTestId("completar-apartamentos");
    await userEvent.type(screen.getByTestId("ubicacion-direccion"), "Calle Uno 12");
    await userEvent.type(screen.getByTestId("ubicacion-ciudad"), "Santo Domingo Este");
    await userEvent.click(await screen.findByTestId("mapa-mover"));

    for (const bad of ["0", "1000"]) {
      await userEvent.clear(field);
      await userEvent.type(field, bad);
      await userEvent.click(screen.getByTestId("ubicacion-continuar"));
      expect(screen.getByTestId("completar-apartamentos-error")).toHaveTextContent("Escribe un número entre 1 y 999.");
    }
    expect(screen.queryByTestId("cita-calendario")).not.toBeInTheDocument();
  });

  it("always resends the prefilled value, the edited one, or null if emptied", async () => {
    await openStep1(draft(24));
    await userEvent.click(screen.getByTestId("completar-inmueble-Building"));
    await finish();
    await waitFor(() => expect(api.completeDraft).toHaveBeenCalledTimes(1));
    expect(api.completeDraft.mock.calls[0][1]).toMatchObject({ propertyType: "Building", apartmentCount: 24 });
  });

  it("sends the edited value", async () => {
    await openStep1(draft(24));
    await userEvent.click(screen.getByTestId("completar-inmueble-Building"));
    await userEvent.clear(screen.getByTestId("completar-apartamentos"));
    await userEvent.type(screen.getByTestId("completar-apartamentos"), "40");
    await finish();
    await waitFor(() => expect(api.completeDraft).toHaveBeenCalledTimes(1));
    expect(api.completeDraft.mock.calls[0][1]).toMatchObject({ apartmentCount: 40 });
  });

  it("sends null when the field is emptied (the body rules)", async () => {
    await openStep1(draft(24));
    await userEvent.click(screen.getByTestId("completar-inmueble-Building"));
    await userEvent.clear(screen.getByTestId("completar-apartamentos"));
    await finish();
    await waitFor(() => expect(api.completeDraft).toHaveBeenCalledTimes(1));
    expect(api.completeDraft.mock.calls[0][1]).toHaveProperty("apartmentCount", null);
  });

  it("with Casa it does not send the chat number", async () => {
    await openStep1(draft(24));
    await userEvent.click(screen.getByTestId("completar-inmueble-House"));
    await finish();
    await waitFor(() => expect(api.completeDraft).toHaveBeenCalledTimes(1));
    expect((api.completeDraft.mock.calls[0][1] as Record<string, unknown>).apartmentCount ?? null).toBeNull();
  });

  it("an apartmentCount error from the server takes the customer back to the data", async () => {
    api.completeDraft.mockRejectedValue(new ApiError("SOLICITUD_INVALIDA", "Revisa tus datos.", undefined, { fields: ["apartmentCount"] }));
    await openStep1(draft(24));
    await userEvent.click(screen.getByTestId("completar-inmueble-Building"));
    await finish();
    expect(await screen.findByTestId("completar-corregir-datos")).toBeInTheDocument();
  });
});
