import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { VisitQuoteDto } from "@/lib/api/types";
import { getStoredQuote, storeQuote } from "@/lib/visits/quoteStore";
import { LocationStep } from "./LocationStep";

const api = vi.hoisted(() => ({ quoteVisit: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

// jsdom no corre Leaflet: el doble deja mover el punto con un botón.
vi.mock("@/components/settings/StartPointMap", () => ({
  StartPointMap: ({ latitude, longitude, onChange, testIdPrefix }: { latitude: number | null; longitude: number | null; onChange: (a: number, b: number) => void; testIdPrefix?: string }) => (
    <div data-testid={testIdPrefix}>
      <span data-testid="mapa-punto">{latitude === null ? "sin punto" : `${latitude},${longitude}`}</span>
      <button type="button" data-testid="mapa-mover" onClick={() => onChange(18.5, -69.9)}>mover</button>
      <button type="button" data-testid="mapa-mover-lejos" onClick={() => onChange(18.9, -70.4)}>mover lejos</button>
      <button type="button" data-testid="mapa-mover-casi" onClick={() => onChange(18.50004, -69.90003)}>mover un poco</button>
    </div>
  ),
}));

const covered: VisitQuoteDto = { status: "Covered", distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null, reason: null, limit: null };
const outOfZone: VisitQuoteDto = { status: "OutOfZone", distanceKm: 22.3, baseFee: 0, distanceFee: 0, total: 0, coverageKm: 15, whatsApp: "+1 809 555 0100", reason: null, limit: null };
const unavailable: VisitQuoteDto = { status: "Unavailable", distanceKm: 0, baseFee: 0, distanceFee: 0, total: 0, coverageKm: 15, whatsApp: null, reason: null, limit: null };
const limitReached: VisitQuoteDto = { ...unavailable, reason: "LimitReached", limit: 2 };

const onContinue = vi.fn();
const geolocation = { getCurrentPosition: vi.fn() };

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  onContinue.mockReset();
  geolocation.getCurrentPosition.mockReset();
  window.sessionStorage.clear();
  Object.defineProperty(navigator, "geolocation", { value: geolocation, configurable: true });
});
afterEach(() => vi.restoreAllMocks());

const fill = async (testId: string, value: string) => userEvent.type(screen.getByTestId(testId), value);

async function fillForm() {
  await fill("ubicacion-direccion", "Calle Uno 12, apto 3");
  await fill("ubicacion-ciudad", "Santo Domingo Este");
}

describe("LocationStep — the form", () => {
  it("asks for address, city and references (optional), shows the map and «Usar mi ubicación actual»", async () => {
    render(<LocationStep onContinue={onContinue} />);

    expect(screen.getByRole("heading", { name: "¿Dónde es la visita?" })).toBeInTheDocument();
    expect(screen.getByLabelText("Dirección")).toBeInTheDocument();
    expect(screen.getByLabelText("Ciudad")).toBeInTheDocument();
    expect(screen.getByLabelText(/Referencias/)).toBeInTheDocument();
    expect(await screen.findByTestId("ubicacion-mapa")).toBeInTheDocument(); // el mapa se carga ya montado
    expect(screen.getByTestId("ubicacion-mi-ubicacion")).toHaveTextContent("Usar mi ubicación actual");
    expect(screen.getByTestId("ubicacion-continuar")).toHaveTextContent("Continuar");
  });

  it("without address, city or a point on the map it explains what is missing and does not continue (SEG-05)", async () => {
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(screen.getByTestId("ubicacion-direccion-error")).toHaveTextContent("Escribe la dirección");
    expect(screen.getByTestId("ubicacion-ciudad-error")).toHaveTextContent("Escribe tu ciudad");
    expect(screen.getByTestId("ubicacion-mapa-error")).toHaveTextContent("Marca en el mapa");
    expect(onContinue).not.toHaveBeenCalled();
    expect(api.quoteVisit).not.toHaveBeenCalled();
  });

  it("an error goes away as soon as that field is corrected", async () => {
    render(<LocationStep onContinue={onContinue} />);
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    await fill("ubicacion-direccion", "Calle Uno");

    expect(screen.queryByTestId("ubicacion-direccion-error")).not.toBeInTheDocument();
    expect(screen.getByTestId("ubicacion-ciudad-error")).toBeInTheDocument();
  });

  it("spaces only do not count as an address", async () => {
    render(<LocationStep onContinue={onContinue} />);
    await fill("ubicacion-direccion", "   ");
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(screen.getByTestId("ubicacion-direccion-error")).toBeInTheDocument();
  });
});

describe("LocationStep — the quote is asked on «Continuar» (TAR-08)", () => {
  it("moving the map many times asks nothing and shows no message under the map", async () => {
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("mapa-mover"));
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));
    await userEvent.click(screen.getByTestId("mapa-mover"));

    expect(api.quoteVisit).not.toHaveBeenCalled();
    expect(screen.getByTestId("mapa-punto")).toHaveTextContent("18.5,-69.9");
    expect(screen.queryByTestId("ubicacion-estado")).not.toBeInTheDocument();
    expect(screen.queryByText(/Calculando|Llegamos a tu zona|No pudimos/)).not.toBeInTheDocument();
  });

  it("«Usar mi ubicación actual» moves the map but does not ask either", async () => {
    geolocation.getCurrentPosition.mockImplementation((ok: (p: unknown) => void) => ok({ coords: { latitude: 18.47, longitude: -69.88 } }));
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-mi-ubicacion"));

    expect(screen.getByTestId("mapa-punto")).toHaveTextContent("18.47,-69.88");
    expect(api.quoteVisit).not.toHaveBeenCalled();
  });

  it("«Continuar» asks once for the point, shows «Calculando…» with the button disabled, and then continues with everything the next step needs (TAR-04)", async () => {
    let answer: (quote: VisitQuoteDto) => void = () => {};
    api.quoteVisit.mockImplementation(() => new Promise<VisitQuoteDto>((resolve) => (answer = resolve)));
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await fill("ubicacion-referencias", "Portón negro");
    await userEvent.click(screen.getByTestId("mapa-mover"));

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    const button = screen.getByTestId("ubicacion-continuar");
    expect(button).toHaveTextContent("Calculando…");
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(onContinue).not.toHaveBeenCalled();

    answer(covered);
    await vi.waitFor(() => expect(onContinue).toHaveBeenCalledTimes(1));

    expect(api.quoteVisit).toHaveBeenCalledTimes(1);
    expect(api.quoteVisit).toHaveBeenCalledWith(18.5, -69.9, undefined);
    expect(onContinue).toHaveBeenCalledWith({
      address: "Calle Uno 12, apto 3",
      city: "Santo Domingo Este",
      references: "Portón negro",
      latitude: 18.5,
      longitude: -69.9,
      quote: covered,
    });
  });

  it("asks for an equipment quote with purpose Equipment, and keeps it apart from a repair quote of the same point", async () => {
    storeQuote(18.5, -69.9, covered);
    const free: VisitQuoteDto = { ...covered, baseFee: 0, distanceFee: 0, total: 0 };
    api.quoteVisit.mockResolvedValue(free);
    render(<LocationStep purpose="Equipment" onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));
    await vi.waitFor(() => expect(onContinue).toHaveBeenCalled());

    expect(api.quoteVisit).toHaveBeenCalledWith(18.5, -69.9, "Equipment");
    expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ quote: free }));
    expect(getStoredQuote(18.5, -69.9, "Equipment")).toEqual(free);
    expect(getStoredQuote(18.5, -69.9)).toEqual(covered);
  });

  it("keeps the result in the tab by point (4 decimals)", async () => {
    api.quoteVisit.mockResolvedValue(covered);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));
    await vi.waitFor(() => expect(onContinue).toHaveBeenCalled());

    expect(getStoredQuote(18.5, -69.9)).toEqual(covered);
    expect(getStoredQuote(18.50004, -69.90003)).toEqual(covered);
    expect(getStoredQuote(18.9, -70.4)).toBeNull();
  });

  it("if the point did not change, «Continuar» again does not ask again (TAR-09)", async () => {
    api.quoteVisit.mockResolvedValue(covered);
    const { unmount } = render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));
    await vi.waitFor(() => expect(onContinue).toHaveBeenCalledTimes(1));
    unmount();

    // Se vuelve a este paso (con otra pantalla en medio) y el punto casi no se movió.
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover-casi"));
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    await vi.waitFor(() => expect(onContinue).toHaveBeenCalledTimes(2));
    expect(api.quoteVisit).toHaveBeenCalledTimes(1);
    expect(onContinue).toHaveBeenLastCalledWith(expect.objectContaining({ quote: covered }));
  });

  it("coming back with the saved location does not ask until the point changes", async () => {
    storeQuote(18.5, -69.9, covered);
    render(<LocationStep onContinue={onContinue} initial={{ address: "Calle Uno", city: "SDE", references: "", latitude: 18.5, longitude: -69.9, quote: covered }} />);

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(api.quoteVisit).not.toHaveBeenCalled();
    expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ latitude: 18.5, longitude: -69.9, quote: covered }));
  });

  it("a failure of the route service is not remembered: coming back to the same point asks again, since a failure spends nothing (TAR-06, TAR-09)", async () => {
    storeQuote(18.5, -69.9, unavailable);
    api.quoteVisit.mockResolvedValue(covered);
    render(<LocationStep onContinue={onContinue} initial={{ address: "Calle Uno", city: "SDE", references: "", latitude: 18.5, longitude: -69.9, quote: unavailable }} />);

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    await vi.waitFor(() => expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ quote: covered })));
    expect(api.quoteVisit).toHaveBeenCalledTimes(1);
  });

  it("the limit reached is remembered: coming back to the same point does not ask again (TAR-09)", async () => {
    storeQuote(18.5, -69.9, limitReached);
    render(<LocationStep onContinue={onContinue} initial={{ address: "Calle Uno", city: "SDE", references: "", latitude: 18.5, longitude: -69.9, quote: limitReached }} />);

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(api.quoteVisit).not.toHaveBeenCalled();
    expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ quote: limitReached }));
  });

  it("a different point asks again", async () => {
    storeQuote(18.5, -69.9, covered);
    api.quoteVisit.mockResolvedValue(unavailable);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    await vi.waitFor(() => expect(onContinue).toHaveBeenCalled());
    expect(api.quoteVisit).toHaveBeenCalledWith(18.9, -70.4, undefined);
  });

  it("a second click while calculating does not ask twice", async () => {
    api.quoteVisit.mockReturnValue(new Promise(() => {}));
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(api.quoteVisit).toHaveBeenCalledTimes(1);
    expect(onContinue).not.toHaveBeenCalled();
  });

  it("when the route service fails it still goes on: the next screen explains it (TAR-06)", async () => {
    api.quoteVisit.mockResolvedValue(unavailable);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    await vi.waitFor(() => expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ quote: unavailable })));
    expect(screen.queryByText(/No pudimos calcular/)).not.toBeInTheDocument();
  });

  it("when the limit was reached it also goes on, with the quote that says so (TAR-09)", async () => {
    api.quoteVisit.mockResolvedValue(limitReached);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    await vi.waitFor(() => expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ quote: limitReached })));
  });

  it("when our API fails it shows its message, stays here and lets the person try again", async () => {
    api.quoteVisit.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo.")).mockResolvedValueOnce(covered);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(await screen.findByTestId("ubicacion-estado-error")).toHaveTextContent("No hay conexión");
    expect(onContinue).not.toHaveBeenCalled();
    expect(screen.getByTestId("ubicacion-continuar")).toBeEnabled();
    expect(getStoredQuote(18.5, -69.9)).toBeNull();

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    await vi.waitFor(() => expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ quote: covered })));
    expect(screen.queryByTestId("ubicacion-estado-error")).not.toBeInTheDocument();
  });

  it("a 429 shows the wait", async () => {
    api.quoteVisit.mockRejectedValue(new ApiError("DEMASIADAS_SOLICITUDES", "Hiciste muchas solicitudes. Espera 30 segundos e intenta de nuevo.", 30));
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(await screen.findByTestId("ubicacion-estado-error")).toHaveTextContent("Espera 30 segundos");
  });
});

describe("LocationStep — more than the coverage (TAR-04)", () => {
  async function goFar() {
    api.quoteVisit.mockResolvedValue(outOfZone);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));
    return screen.findByTestId("ubicacion-fuera-de-zona");
  }

  it("offers WhatsApp with the location, does not continue, shows no «Continuar», and hides the form", async () => {
    const panel = await goFar();

    expect(onContinue).not.toHaveBeenCalled();
    expect(panel).toHaveTextContent("Estás a más de 15 km");
    expect(panel).toHaveTextContent("Para esta zona coordinamos por WhatsApp. El mensaje ya lleva tu servicio y tu ubicación.");
    const link = screen.getByTestId("ubicacion-whatsapp");
    expect(link).toHaveTextContent("Escribir por WhatsApp");
    expect(link.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/18095550100\?text=/);
    expect(decodeURIComponent(link.getAttribute("href")!)).toContain("maps?q=18.9,-70.4");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(screen.queryByTestId("ubicacion-continuar")).not.toBeInTheDocument();
    expect(screen.getByTestId("ubicacion-direccion")).not.toBeVisible();
  });

  it("«Cambiar la ubicación» brings the form back with what was typed", async () => {
    await goFar();

    await userEvent.click(screen.getByTestId("ubicacion-cambiar"));

    expect(screen.queryByTestId("ubicacion-fuera-de-zona")).not.toBeInTheDocument();
    expect(screen.getByTestId("ubicacion-direccion")).toHaveValue("Calle Uno 12, apto 3");
    expect(screen.getByTestId("ubicacion-direccion")).toBeVisible();
    expect(screen.getByTestId("ubicacion-continuar")).toBeEnabled();
  });

  it("without a WhatsApp number from the business there is no button, and it says so", async () => {
    api.quoteVisit.mockResolvedValue({ ...outOfZone, whatsApp: null });
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    const panel = await screen.findByTestId("ubicacion-fuera-de-zona");

    expect(screen.queryByTestId("ubicacion-whatsapp")).not.toBeInTheDocument();
    expect(panel).toHaveTextContent("número de WhatsApp");
  });

  it("moving the pin back inside the zone and continuing goes on", async () => {
    api.quoteVisit.mockResolvedValueOnce(outOfZone).mockResolvedValueOnce(covered);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));
    await screen.findByTestId("ubicacion-fuera-de-zona");

    await userEvent.click(screen.getByTestId("ubicacion-cambiar"));
    await userEvent.click(screen.getByTestId("mapa-mover"));
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    await vi.waitFor(() => expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ quote: covered })));
    expect(screen.queryByTestId("ubicacion-fuera-de-zona")).not.toBeInTheDocument();
  });
});

describe("LocationStep — «Usar mi ubicación actual»", () => {
  it("puts the map on the position of the device", async () => {
    geolocation.getCurrentPosition.mockImplementation((ok: (p: unknown) => void) => ok({ coords: { latitude: 18.47, longitude: -69.88 } }));
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-mi-ubicacion"));

    expect(screen.getByTestId("mapa-punto")).toHaveTextContent("18.47,-69.88");
  });

  it("when the position is denied it says to move the map instead", async () => {
    geolocation.getCurrentPosition.mockImplementation((_ok: unknown, fail: () => void) => fail());
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-mi-ubicacion"));

    expect(screen.getByTestId("ubicacion-mi-ubicacion-error")).toHaveTextContent("Mueve el mapa");
    expect(api.quoteVisit).not.toHaveBeenCalled();
  });

  it.each([
    [1, "permisos del sitio"],
    [2, "ubicación del teléfono esté encendida"],
    [3, "Tardamos demasiado"],
  ])("says why when the browser fails with code %i", async (code, text) => {
    geolocation.getCurrentPosition.mockImplementation((_ok: unknown, fail: (e: { code: number }) => void) => fail({ code }));
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-mi-ubicacion"));

    expect(screen.getByTestId("ubicacion-mi-ubicacion-error")).toHaveTextContent(text);
    expect(screen.getByTestId("ubicacion-mi-ubicacion-error")).toHaveTextContent(/mueve el mapa/i);
  });

  it("without geolocation in the browser it says the same", async () => {
    Object.defineProperty(navigator, "geolocation", { value: undefined, configurable: true });
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-mi-ubicacion"));

    expect(screen.getByTestId("ubicacion-mi-ubicacion-error")).toHaveTextContent("Mueve el mapa");
  });
});
