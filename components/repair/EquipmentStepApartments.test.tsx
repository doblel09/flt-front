import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { EMPTY_DRAFT, RepairDraftProvider } from "@/lib/repair/draft";
import type { RepairDraft } from "@/lib/repair/draft";
import { ConfirmStep } from "./ConfirmStep";
import { EquipmentStep } from "./EquipmentStep";

const api = vi.hoisted(() => ({ getPublicBrands: vi.fn(), uploadPhoto: vi.fn(), createRepair: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const quote = { status: "Covered" as const, distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null };
const FULL: RepairDraft = {
  ...EMPTY_DRAFT,
  brand: "b-kocom", brandName: "Kocom", model: "KS-100", symptoms: ["NoRing"], propertyType: "Building", photos: [],
  location: { address: "Calle Duarte 12", city: "Santo Domingo Este", references: "", latitude: 18.48, longitude: -69.83, quote },
  appointment: { hold: { id: "h1", date: "2026-12-23", start: "11:00", end: "12:00", expiresAt: "2026-12-22T15:10:00Z" }, quote },
};

function renderStep(onContinue = vi.fn()) {
  render(<RepairDraftProvider><EquipmentStep onContinue={onContinue} /></RepairDraftProvider>);
  return onContinue;
}

async function fillBase() {
  await screen.findByRole("option", { name: "Kocom" });
  await userEvent.selectOptions(screen.getByTestId("reparar-marca"), "b-kocom");
  await userEvent.click(screen.getByTestId("reparar-sintoma-NoRing"));
}

beforeEach(() => {
  window.sessionStorage.clear();
  Object.values(api).forEach((m) => m.mockReset());
  api.getPublicBrands.mockResolvedValue([{ id: "b-kocom", name: "Kocom" }]);
  api.createRepair.mockResolvedValue({ id: "o1", number: "0001", status: "Pending", trackingCode: "abc", total: 1420, appointment: null });
});

describe("Reparar paso 1 — cantidad de apartamentos (CAP-05, CAP-06)", () => {
  it("shows «Cantidad de apartamentos» only when the property is Edificio, without reloading", async () => {
    renderStep();
    await fillBase();
    expect(screen.queryByTestId("reparar-apartamentos")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("reparar-inmueble-Building"));
    const field = screen.getByTestId("reparar-apartamentos");
    expect(screen.getByLabelText(/Cantidad de apartamentos/)).toBe(field);
    expect(field).toHaveAttribute("placeholder", "Ejemplo: 24");
    expect(screen.getByTestId("reparar-apartamentos-ayuda")).toHaveTextContent("Opcional. Nos ayuda a preparar la visita.");

    await userEvent.click(screen.getByTestId("reparar-inmueble-House"));
    expect(screen.queryByTestId("reparar-apartamentos")).not.toBeInTheDocument();
  });

  it("CAP-06: can be left empty and continues", async () => {
    const onContinue = renderStep();
    await fillBase();
    await userEvent.click(screen.getByTestId("reparar-inmueble-Building"));
    await userEvent.click(screen.getByTestId("reparar-continuar"));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("does not continue with 0 or 1000 and shows «Escribe un número entre 1 y 999.»", async () => {
    const onContinue = renderStep();
    await fillBase();
    await userEvent.click(screen.getByTestId("reparar-inmueble-Building"));
    for (const bad of ["0", "1000"]) {
      await userEvent.clear(screen.getByTestId("reparar-apartamentos"));
      await userEvent.type(screen.getByTestId("reparar-apartamentos"), bad);
      await userEvent.click(screen.getByTestId("reparar-continuar"));
      expect(screen.getByTestId("reparar-apartamentos-error")).toHaveTextContent("Escribe un número entre 1 y 999.");
    }
    expect(onContinue).not.toHaveBeenCalled();

    await userEvent.clear(screen.getByTestId("reparar-apartamentos"));
    await userEvent.type(screen.getByTestId("reparar-apartamentos"), "24");
    await userEvent.click(screen.getByTestId("reparar-continuar"));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("a number typed and then a change to Casa does not stay in the draft", async () => {
    renderStep();
    await fillBase();
    await userEvent.click(screen.getByTestId("reparar-inmueble-Building"));
    await userEvent.type(screen.getByTestId("reparar-apartamentos"), "24");
    await userEvent.click(screen.getByTestId("reparar-inmueble-House"));
    await userEvent.click(screen.getByTestId("reparar-inmueble-Building"));
    expect(screen.getByTestId("reparar-apartamentos")).toHaveValue(null);
  });
});

describe("Reparar paso 4 — envío (CAP-05)", () => {
  async function send(draft: Partial<RepairDraft>) {
    window.sessionStorage.setItem("flt-repair-draft", JSON.stringify({ ...FULL, ...draft }));
    render(<RepairDraftProvider><ConfirmStep /></RepairDraftProvider>);
    await userEvent.type(await screen.findByTestId("confirmar-nombre"), "Ana Pérez");
    await userEvent.type(screen.getByTestId("confirmar-celular"), "809 555 0100");
    await userEvent.click(screen.getByTestId("confirmar-terminos"));
    await userEvent.click(screen.getByTestId("confirmar-enviar"));
  }

  it("sends the number with Edificio", async () => {
    await send({ apartmentCount: "24" });
    expect(api.createRepair.mock.calls[0][0]).toMatchObject({ propertyType: "Building", apartmentCount: 24 });
  });

  it("sends no number when empty", async () => {
    await send({ apartmentCount: "" });
    expect((api.createRepair.mock.calls[0][0] as Record<string, unknown>).apartmentCount ?? null).toBeNull();
  });

  it("never sends the number with Casa, even if one was saved before", async () => {
    await send({ propertyType: "House", apartmentCount: "24" });
    expect((api.createRepair.mock.calls[0][0] as Record<string, unknown>).apartmentCount ?? null).toBeNull();
  });

  it("an apartmentCount server error takes the customer back to step 1", async () => {
    api.createRepair.mockRejectedValue(new ApiError("SOLICITUD_INVALIDA", "Revisa los datos.", undefined, { fields: ["apartmentCount"] }));
    await send({ apartmentCount: "24" });
    expect(await screen.findByTestId("confirmar-corregir")).toHaveAttribute("href", "/reparar");
  });
});
