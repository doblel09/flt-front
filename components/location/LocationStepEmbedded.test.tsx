import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VisitQuoteDto } from "@/lib/api/types";
import { LocationStep } from "./LocationStep";

const api = vi.hoisted(() => ({ quoteVisit: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

vi.mock("@/components/settings/StartPointMap", () => ({
  StartPointMap: ({ onChange, testIdPrefix }: { onChange: (a: number, b: number) => void; testIdPrefix?: string }) => (
    <div data-testid={testIdPrefix}>
      <button type="button" data-testid="mapa-mover" onClick={() => onChange(18.5, -69.9)}>mover</button>
      <button type="button" data-testid="mapa-mover-lejos" onClick={() => onChange(18.9, -70.4)}>mover lejos</button>
    </div>
  ),
}));

const covered: VisitQuoteDto = { status: "Covered", distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null, reason: null, limit: null };
const outOfZone: VisitQuoteDto = { status: "OutOfZone", distanceKm: 22.3, baseFee: 0, distanceFee: 0, total: 0, coverageKm: 15, whatsApp: "+1 809 555 0100", reason: null, limit: null };
const onContinue = vi.fn();

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  onContinue.mockReset();
  window.sessionStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

async function fillAndMark() {
  await userEvent.type(screen.getByTestId("ubicacion-direccion"), "Calle Uno 12");
  await userEvent.type(screen.getByTestId("ubicacion-ciudad"), "Santo Domingo Este");
  await userEvent.click(await screen.findByTestId("mapa-mover"));
}

describe("LocationStep embebido (028.5)", () => {
  it("is a section of another screen: no page title, same fields", async () => {
    render(<LocationStep embedded onContinue={onContinue} />);

    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "¿Dónde es la visita?" })).toBeInTheDocument();
    expect(screen.getByTestId("ubicacion-direccion")).toBeInTheDocument();
    expect(screen.getByTestId("ubicacion-mi-ubicacion")).toHaveTextContent("Usar mi ubicación actual");
  });

  it("does not continue when the outside check fails, but still points at its own missing fields", async () => {
    const beforeContinue = vi.fn().mockReturnValue(false);
    render(<LocationStep embedded beforeContinue={beforeContinue} onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(beforeContinue).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("ubicacion-direccion-error")).toBeInTheDocument();
    expect(onContinue).not.toHaveBeenCalled();
    expect(api.quoteVisit).not.toHaveBeenCalled();
  });

  it("with everything right it calculates once on «Continuar» and continues", async () => {
    api.quoteVisit.mockResolvedValue(covered);
    render(<LocationStep embedded beforeContinue={() => true} onContinue={onContinue} />);
    await fillAndMark();

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(api.quoteVisit).toHaveBeenCalledTimes(1);
    expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ address: "Calle Uno 12", city: "Santo Domingo Este", latitude: 18.5, longitude: -69.9, quote: covered }));
  });

  it("more than 15 km: warns below the form (what was typed stays), offers WhatsApp and blocks «Continuar» until the point changes", async () => {
    api.quoteVisit.mockResolvedValueOnce(outOfZone).mockResolvedValueOnce(covered);
    render(<LocationStep embedded onContinue={onContinue} />);
    await fillAndMark();

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(await screen.findByTestId("ubicacion-fuera-de-zona")).toHaveTextContent("Estás a más de 15 km");
    expect(screen.getByTestId("ubicacion-fuera-de-zona")).toHaveTextContent("No creamos la orden.");
    expect(screen.getByTestId("ubicacion-whatsapp")).toHaveAttribute("href", expect.stringContaining("wa.me/18095550100"));
    expect(screen.getByTestId("ubicacion-direccion")).toHaveValue("Calle Uno 12");
    expect(screen.getByTestId("ubicacion-direccion")).toBeVisible();
    expect(screen.getByTestId("ubicacion-continuar")).toBeDisabled();
    expect(screen.getByTestId("ubicacion-cambia-direccion")).toHaveTextContent("Cambia la dirección para continuar.");
    expect(onContinue).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));

    expect(screen.queryByTestId("ubicacion-fuera-de-zona")).not.toBeInTheDocument();
    expect(screen.getByTestId("ubicacion-continuar")).toBeEnabled();
  });
});
