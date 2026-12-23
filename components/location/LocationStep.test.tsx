import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { VisitQuoteDto } from "@/lib/api/types";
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
    </div>
  ),
}));

const covered: VisitQuoteDto = { status: "Covered", distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null };
const outOfZone: VisitQuoteDto = { status: "OutOfZone", distanceKm: 22.3, baseFee: 0, distanceFee: 0, total: 0, coverageKm: 15, whatsApp: "+1 809 555 0100" };
const unavailable: VisitQuoteDto = { status: "Unavailable", distanceKm: 0, baseFee: 0, distanceFee: 0, total: 0, coverageKm: 15, whatsApp: null };

const onContinue = vi.fn();
const geolocation = { getCurrentPosition: vi.fn() };

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  onContinue.mockReset();
  geolocation.getCurrentPosition.mockReset();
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

describe("LocationStep — the distance", () => {
  it("moving the map asks for the quote of that point and says how far it is", async () => {
    api.quoteVisit.mockResolvedValue(covered);
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("mapa-mover"));

    expect(screen.getByTestId("ubicacion-estado")).toHaveTextContent("Calculando la distancia");
    expect(await screen.findByText("Llegamos a tu zona. Estás a 8.4 km.")).toBeInTheDocument();
    expect(api.quoteVisit).toHaveBeenCalledTimes(1);
    expect(api.quoteVisit).toHaveBeenCalledWith(18.5, -69.9);
  });

  it("while the person keeps moving the map only the last point is asked", async () => {
    api.quoteVisit.mockResolvedValue(covered);
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("mapa-mover"));
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));

    await screen.findByText(/Llegamos a tu zona/);
    expect(api.quoteVisit).toHaveBeenCalledTimes(1);
    expect(api.quoteVisit).toHaveBeenCalledWith(18.9, -70.4);
  });

  it("an answer for an old point does not replace the one for the new point", async () => {
    let resolveOld: (quote: VisitQuoteDto) => void = () => {};
    api.quoteVisit
      .mockImplementationOnce(() => new Promise<VisitQuoteDto>((resolve) => (resolveOld = resolve)))
      .mockResolvedValueOnce(outOfZone);
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("mapa-mover"));
    await vi.waitFor(() => expect(api.quoteVisit).toHaveBeenCalledTimes(1));
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));
    await screen.findByTestId("ubicacion-fuera-de-zona");

    await act(async () => resolveOld(covered));

    expect(screen.getByTestId("ubicacion-fuera-de-zona")).toBeInTheDocument();
    expect(screen.queryByText(/Llegamos a tu zona/)).not.toBeInTheDocument();
  });

  it("continues with everything the next step needs when the point is covered (TAR-04)", async () => {
    api.quoteVisit.mockResolvedValue(covered);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await fill("ubicacion-referencias", "Portón negro");
    await userEvent.click(screen.getByTestId("mapa-mover"));
    await screen.findByText(/Llegamos a tu zona/);

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(onContinue).toHaveBeenCalledWith({
      address: "Calle Uno 12, apto 3",
      city: "Santo Domingo Este",
      references: "Portón negro",
      latitude: 18.5,
      longitude: -69.9,
      quote: covered,
    });
  });

  it("does not continue while the distance is still being calculated", async () => {
    api.quoteVisit.mockReturnValue(new Promise(() => {}));
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));

    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(onContinue).not.toHaveBeenCalled();
  });

  it("when the route service fails it lets the person continue: the technician will coordinate (TAR-06)", async () => {
    api.quoteVisit.mockResolvedValue(unavailable);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));

    expect(await screen.findByText(/No pudimos calcular la distancia/)).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));

    expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ quote: unavailable }));
  });

  it("when our API fails it shows its message, does not continue and tries again at the next move", async () => {
    api.quoteVisit.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo.")).mockResolvedValueOnce(covered);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover"));

    expect(await screen.findByTestId("ubicacion-estado-error")).toHaveTextContent("No hay conexión");
    await userEvent.click(screen.getByTestId("ubicacion-continuar"));
    expect(onContinue).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));
    expect(await screen.findByText(/Llegamos a tu zona/)).toBeInTheDocument();
  });

  it("a 429 shows the wait", async () => {
    api.quoteVisit.mockRejectedValue(new ApiError("DEMASIADAS_SOLICITUDES", "Hiciste muchas solicitudes. Espera 30 segundos e intenta de nuevo.", 30));
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("mapa-mover"));

    expect(await screen.findByTestId("ubicacion-estado-error")).toHaveTextContent("Espera 30 segundos");
  });
});

describe("LocationStep — more than the coverage (TAR-04)", () => {
  async function goFar() {
    api.quoteVisit.mockResolvedValue(outOfZone);
    render(<LocationStep onContinue={onContinue} />);
    await fillForm();
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));
    return screen.findByTestId("ubicacion-fuera-de-zona");
  }

  it("offers WhatsApp with the location, shows no «Continuar», and hides the form", async () => {
    const panel = await goFar();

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
  });

  it("without a WhatsApp number from the business there is no button, and it says so", async () => {
    api.quoteVisit.mockResolvedValue({ ...outOfZone, whatsApp: null });
    render(<LocationStep onContinue={onContinue} />);
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));

    const panel = await screen.findByTestId("ubicacion-fuera-de-zona");

    expect(screen.queryByTestId("ubicacion-whatsapp")).not.toBeInTheDocument();
    expect(panel).toHaveTextContent("número de WhatsApp");
  });

  it("moving back inside the zone leaves the out-of-zone view", async () => {
    api.quoteVisit.mockResolvedValueOnce(outOfZone).mockResolvedValueOnce(covered);
    render(<LocationStep onContinue={onContinue} />);
    await userEvent.click(screen.getByTestId("mapa-mover-lejos"));
    await screen.findByTestId("ubicacion-fuera-de-zona");

    await userEvent.click(screen.getByTestId("ubicacion-cambiar"));
    await userEvent.click(screen.getByTestId("mapa-mover"));

    expect(await screen.findByText(/Llegamos a tu zona/)).toBeInTheDocument();
    expect(screen.queryByTestId("ubicacion-fuera-de-zona")).not.toBeInTheDocument();
  });
});

describe("LocationStep — «Usar mi ubicación actual»", () => {
  it("puts the map on the position of the device and asks for the quote", async () => {
    geolocation.getCurrentPosition.mockImplementation((ok: (p: unknown) => void) => ok({ coords: { latitude: 18.47, longitude: -69.88 } }));
    api.quoteVisit.mockResolvedValue(covered);
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-mi-ubicacion"));

    expect(screen.getByTestId("mapa-punto")).toHaveTextContent("18.47,-69.88");
    expect(await screen.findByText(/Llegamos a tu zona/)).toBeInTheDocument();
    expect(api.quoteVisit).toHaveBeenCalledWith(18.47, -69.88);
  });

  it("when the position is denied it says to move the map instead", async () => {
    geolocation.getCurrentPosition.mockImplementation((_ok: unknown, fail: () => void) => fail());
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-mi-ubicacion"));

    expect(screen.getByTestId("ubicacion-mi-ubicacion-error")).toHaveTextContent("Mueve el mapa");
    expect(api.quoteVisit).not.toHaveBeenCalled();
  });

  it("without geolocation in the browser it says the same", async () => {
    Object.defineProperty(navigator, "geolocation", { value: undefined, configurable: true });
    render(<LocationStep onContinue={onContinue} />);

    await userEvent.click(screen.getByTestId("ubicacion-mi-ubicacion"));

    expect(screen.getByTestId("ubicacion-mi-ubicacion-error")).toHaveTextContent("Mueve el mapa");
  });
});
