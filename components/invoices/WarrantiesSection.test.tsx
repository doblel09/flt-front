import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { WarrantyDto } from "@/lib/api/types";
import { WarrantiesSection } from "./WarrantiesSection";

const api = vi.hoisted(() => ({ getWarranties: vi.fn(), updateWarranties: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const EMPTY: WarrantyDto[] = [
  { type: "Electronics", title: "Electrónicos", days: null, usedDays: null, coverage: null, exclusions: null, isConfigured: false },
  { type: "NewEquipment", title: "Intercomunicadores nuevos", days: null, usedDays: null, coverage: null, exclusions: null, isConfigured: false },
  { type: "Repair", title: "Reparaciones", days: null, usedDays: null, coverage: null, exclusions: null, isConfigured: false },
];

beforeEach(() => {
  api.getWarranties.mockReset();
  api.updateWarranties.mockReset();
  api.getWarranties.mockResolvedValue(EMPTY);
});

describe("WarrantiesSection", () => {
  it("shows three cards and the used days only for electronics", async () => {
    render(<WarrantiesSection />);
    expect(await screen.findByTestId("garantias-tarjeta-Electronics")).toBeInTheDocument();
    expect(screen.getByTestId("garantias-tarjeta-NewEquipment")).toBeInTheDocument();
    expect(screen.getByTestId("garantias-tarjeta-Repair")).toBeInTheDocument();
    expect(screen.getByTestId("garantias-dias-usados-Electronics")).toBeInTheDocument();
    expect(screen.queryByTestId("garantias-dias-usados-Repair")).not.toBeInTheDocument();
  });

  it("saves the values and shows the confirmation", async () => {
    api.updateWarranties.mockResolvedValue(EMPTY);
    render(<WarrantiesSection />);

    await userEvent.type(await screen.findByTestId("garantias-dias-Repair"), "90");
    await userEvent.type(screen.getByTestId("garantias-cobertura-Repair"), "Mano de obra y piezas");
    await userEvent.type(screen.getByTestId("garantias-exclusiones-Repair"), "Golpes");
    await userEvent.click(screen.getByTestId("garantias-guardar"));

    expect(api.updateWarranties).toHaveBeenCalledWith([
      { type: "Electronics", days: null, usedDays: null, coverage: null, exclusions: null },
      { type: "NewEquipment", days: null, usedDays: null, coverage: null, exclusions: null },
      { type: "Repair", days: 90, usedDays: null, coverage: "Mano de obra y piezas", exclusions: "Golpes" },
    ]);
    expect(await screen.findByTestId("garantias-guardado")).toHaveTextContent("Garantías guardadas.");
  });

  it("rejects days that are not whole numbers before asking the server", async () => {
    render(<WarrantiesSection />);
    await userEvent.type(await screen.findByTestId("garantias-dias-Repair"), "-3");
    await userEvent.click(screen.getByTestId("garantias-guardar"));
    expect(await screen.findByTestId("garantias-dias-Repair-error")).toHaveTextContent("número entero");
    expect(api.updateWarranties).not.toHaveBeenCalled();
  });

  it("shows the server error and the load error", async () => {
    api.updateWarranties.mockRejectedValue(new ApiError("GARANTIA_INVALIDA", "Revisa la garantía."));
    render(<WarrantiesSection />);
    await userEvent.click(await screen.findByTestId("garantias-guardar"));
    expect(await screen.findByTestId("garantias-error-guardar")).toHaveTextContent("Revisa la garantía.");
  });

  it("shows the load error and retries", async () => {
    api.getWarranties.mockRejectedValueOnce(new ApiError("X", "Falló.")).mockResolvedValueOnce(EMPTY);
    render(<WarrantiesSection />);
    expect(await screen.findByTestId("garantias-error")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("garantias-reintentar"));
    expect(await screen.findByTestId("garantias-tarjeta-Repair")).toBeInTheDocument();
  });
});
