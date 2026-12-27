import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { HoldDto, SlotsDto, VisitQuoteDto } from "@/lib/api/types";
import { storeQuote } from "@/lib/visits/quoteStore";
import { AppointmentStep } from "./AppointmentStep";

const api = vi.hoisted(() => ({ quoteVisit: vi.fn(), findSlots: vi.fn(), holdSlot: vi.fn(), releaseHold: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

// 14 días: martes 22 de diciembre de 2026 a lunes 4 de enero de 2027.
const DATES = ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"];
const slot = (start: string) => ({ start, end: `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00` });

const covered: VisitQuoteDto = { status: "Covered", distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null, reason: null, limit: null };

const LAT = 18.4861;
const LON = -69.8312;
/** El cálculo lo guardó la ubicación al pulsar «Continuar» (TAR-08): este paso solo lo lee. */
const saveQuote = (quote: VisitQuoteDto) => storeQuote(LAT, LON, quote);

function slots(overrides: Record<string, string[]> = {}): SlotsDto {
  const withHours: Record<string, string[]> = { "2026-12-23": ["08:00", "11:00", "11:30", "14:00", "14:30", "16:00"], "2026-12-24": ["09:00"], ...overrides };
  return { status: "Covered", days: DATES.map((date) => ({ date, slots: (withHours[date] ?? []).map(slot) })) };
}

const hold = (date: string, start: string, id = "h1"): HoldDto => ({ id, date, start, end: slot(start).end, expiresAt: "2026-12-22T15:10:00Z" });
const onContinue = vi.fn();

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  onContinue.mockReset();
  window.sessionStorage.clear();
  saveQuote(covered);
  api.findSlots.mockResolvedValue(slots());
});
afterEach(() => vi.restoreAllMocks());

const renderStep = () => render(<AppointmentStep latitude={18.4861} longitude={-69.8312} onContinue={onContinue} />);
const ready = () => screen.findByTestId("cita-calendario");
const dayButton = (date: string) => screen.getByTestId(`cita-dia-${date}`);

describe("AppointmentStep — the calendar and the hours (CIT-01)", () => {
  it("reads the saved quote, asks only for the hours of the point and shows loading meanwhile (TAR-08)", async () => {
    renderStep();

    expect(screen.getByTestId("cita-cargando")).toBeInTheDocument();
    await ready();
    expect(api.quoteVisit).not.toHaveBeenCalled();
    expect(api.findSlots).toHaveBeenCalledWith(18.4861, -69.8312);
  });

  it("shows the title, the 14 days with the month names and the weekday headers", async () => {
    renderStep();
    await ready();

    expect(screen.getByRole("heading", { name: "Elige fecha y hora" })).toBeInTheDocument();
    expect(screen.getByText("Puedes agendar dentro de los próximos 14 días.")).toBeInTheDocument();
    expect(screen.getByTestId("cita-mes")).toHaveTextContent("Diciembre y enero");
    expect(screen.getAllByTestId(/^cita-dia-/)).toHaveLength(14);
    for (const name of ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]) expect(screen.getByText(name)).toBeInTheDocument();
  });

  it("days with no hours are disabled; days with hours can be chosen", async () => {
    renderStep();
    await ready();

    expect(dayButton("2026-12-25")).toBeDisabled();
    expect(dayButton("2026-12-22")).toBeDisabled();
    expect(dayButton("2026-12-23")).toBeEnabled();
    expect(dayButton("2026-12-24")).toBeEnabled();
  });

  it("starts on the first day that has hours and lists them like the design", async () => {
    renderStep();
    await ready();

    expect(dayButton("2026-12-23")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("cita-horas-titulo")).toHaveTextContent("Horas para el miércoles 23");
    const hours = screen.getAllByTestId(/^cita-hora-/).map((b) => b.textContent);
    expect(hours).toEqual(["8:00 a. m.", "11:00 a. m.", "11:30 a. m.", "2:00 p. m.", "2:30 p. m.", "4:00 p. m."]);
  });

  it("choosing another day changes the hours", async () => {
    renderStep();
    await ready();

    await userEvent.click(dayButton("2026-12-24"));

    expect(screen.getByTestId("cita-horas-titulo")).toHaveTextContent("Horas para el jueves 24");
    expect(screen.getAllByTestId(/^cita-hora-/)).toHaveLength(1);
  });

  it("when no day has hours it says so and offers no choice", async () => {
    api.findSlots.mockResolvedValue(slots({ "2026-12-23": [], "2026-12-24": [] }));
    renderStep();

    expect(await screen.findByTestId("cita-sin-horas")).toHaveTextContent("Por ahora no hay horas disponibles en los próximos 14 días.");
    expect(screen.queryByTestId("cita-continuar")).not.toBeInTheDocument();
  });

  it("shows the notes of the design", async () => {
    renderStep();
    await ready();

    expect(screen.getByText("Apartamos la hora por 10 minutos mientras terminas.")).toBeInTheDocument();
    expect(screen.getByTestId("cita-pendiente")).toHaveTextContent("La cita queda pendiente hasta que la aprobemos.");
  });
});

describe("AppointmentStep — the charge (REP-03)", () => {
  it("shows base fee, distance and total before sending", async () => {
    renderStep();
    await ready();

    const card = screen.getByTestId("cita-cobro");
    expect(card).toHaveTextContent("Cobro de la visita");
    expect(screen.getByTestId("cita-cobro-base")).toHaveTextContent("Evaluación");
    expect(screen.getByTestId("cita-cobro-base")).toHaveTextContent("RD$1,000");
    expect(screen.getByTestId("cita-cobro-distancia")).toHaveTextContent("Distancia, 8.4 km");
    expect(screen.getByTestId("cita-cobro-distancia")).toHaveTextContent("RD$420");
    expect(screen.getByTestId("cita-cobro-total")).toHaveTextContent("RD$1,420");
    expect(card).toHaveTextContent("Puedes pagar después de recibir la visita. Si decides proceder con la reparación luego de una cotización, te descontamos este monto completo.");
  });
});

describe("AppointmentStep — the summary of the visit (diseño reparar-3-cita-resumen)", () => {
  it("shows the city, the distance and a link to change the location, above the calendar", async () => {
    render(<AppointmentStep latitude={LAT} longitude={LON} city="Santo Domingo Este" onContinue={onContinue} />);
    await ready();

    const summary = screen.getByTestId("cita-resumen-visita");
    expect(summary).toHaveTextContent("Visita en Santo Domingo Este");
    expect(summary).toHaveTextContent("Estás a 8.4 km · Llegamos a tu zona");
    expect(screen.getByTestId("cita-cambiar-ubicacion")).toHaveAttribute("href", "/reparar/ubicacion");
  });
});

describe("AppointmentStep — holding an hour (CIT-04)", () => {
  it("choosing an hour holds it and enables «Continuar»", async () => {
    api.holdSlot.mockResolvedValue(hold("2026-12-23", "11:00"));
    renderStep();
    await ready();
    expect(screen.getByTestId("cita-continuar")).toBeDisabled();

    await userEvent.click(screen.getByTestId("cita-hora-11:00"));

    expect(api.holdSlot).toHaveBeenCalledWith(18.4861, -69.8312, "2026-12-23", "11:00", undefined);
    expect(await screen.findByTestId("cita-hora-11:00")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("cita-continuar")).toBeEnabled();
  });

  it("choosing another hour replaces the hold of the first", async () => {
    api.holdSlot.mockResolvedValueOnce(hold("2026-12-23", "11:00", "h1")).mockResolvedValueOnce(hold("2026-12-23", "14:00", "h2"));
    renderStep();
    await ready();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await screen.findByTestId("cita-continuar");

    await userEvent.click(screen.getByTestId("cita-hora-14:00"));

    expect(api.holdSlot).toHaveBeenLastCalledWith(18.4861, -69.8312, "2026-12-23", "14:00", "h1");
    expect(screen.getByTestId("cita-hora-14:00")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("cita-hora-11:00")).toHaveAttribute("aria-pressed", "false");
  });

  it("«Continuar» hands over the hold and the quote", async () => {
    const held = hold("2026-12-23", "11:00");
    api.holdSlot.mockResolvedValue(held);
    renderStep();
    await ready();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await screen.findByTestId("cita-continuar");

    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(onContinue).toHaveBeenCalledWith({ hold: held, quote: covered });
  });

  it("the hold is kept when the person changes the day without choosing another hour", async () => {
    api.holdSlot.mockResolvedValue(hold("2026-12-23", "11:00"));
    renderStep();
    await ready();
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    await screen.findByTestId("cita-continuar");

    await userEvent.click(dayButton("2026-12-24"));
    await userEvent.click(dayButton("2026-12-23"));

    expect(screen.getByTestId("cita-hora-11:00")).toHaveAttribute("aria-pressed", "true");
    expect(api.holdSlot).toHaveBeenCalledTimes(1);
  });
});

describe("AppointmentStep — two clients, one hour (CIT-05, E2E-10)", () => {
  it("when the hour was just taken it says so, shows the other hours and keeps the person on the step", async () => {
    api.holdSlot.mockRejectedValue(
      new ApiError("HORA_NO_DISPONIBLE", "Esa hora ya no está disponible. Elige otra.", undefined, { days: slots({ "2026-12-23": ["14:00", "16:00"] }).days }),
    );
    renderStep();
    await ready();

    await userEvent.click(screen.getByTestId("cita-hora-11:00"));

    expect(await screen.findByTestId("cita-error")).toHaveTextContent("Esa hora ya no está disponible. Elige otra.");
    expect(screen.getAllByTestId(/^cita-hora-/).map((b) => b.textContent)).toEqual(["2:00 p. m.", "4:00 p. m."]);
    expect(screen.getByTestId("cita-continuar")).toBeDisabled();
    expect(screen.getByTestId("cita-cobro-total")).toHaveTextContent("RD$1,420"); // sigue en el mismo paso, con sus datos
  });

  it("another error while holding shows its message and keeps the hours", async () => {
    api.holdSlot.mockRejectedValue(new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo."));
    renderStep();
    await ready();

    await userEvent.click(screen.getByTestId("cita-hora-11:00"));

    expect(await screen.findByTestId("cita-error")).toHaveTextContent("No hay conexión");
    expect(screen.getAllByTestId(/^cita-hora-/)).toHaveLength(6);
  });
});

describe("AppointmentStep — when there are no hours to offer", () => {
  it("more than the coverage: no calendar, and a way back to the location", async () => {
    saveQuote({ ...covered, status: "OutOfZone", total: 0 });
    api.findSlots.mockResolvedValue({ status: "OutOfZone", days: slots().days.map((d) => ({ ...d, slots: [] })) });
    renderStep();

    const panel = await screen.findByTestId("cita-fuera-de-zona");

    expect(panel).toHaveTextContent("Tu ubicación queda fuera de la zona");
    expect(screen.getByTestId("cita-cambiar-ubicacion")).toHaveAttribute("href", "/reparar/ubicacion");
    expect(screen.queryByTestId("cita-calendario")).not.toBeInTheDocument();
  });

  it("when the distance could not be measured it lets the person continue with no hour and no charge (TAR-06)", async () => {
    const unavailable: VisitQuoteDto = { ...covered, status: "Unavailable", distanceKm: 0, baseFee: 0, distanceFee: 0, total: 0 };
    saveQuote(unavailable);
    renderStep();

    expect(await screen.findByTestId("cita-no-disponible")).toHaveTextContent("No pudimos calcular la distancia");
    expect(screen.getByTestId("cita-sin-medir")).toHaveTextContent("el técnico coordinará contigo la visita");
    expect(screen.queryByTestId("cita-limite")).not.toBeInTheDocument();
    expect(api.quoteVisit).not.toHaveBeenCalled();
    expect(api.findSlots).not.toHaveBeenCalled();
    expect(screen.queryByTestId("cita-calendario")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cita-cobro")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(onContinue).toHaveBeenCalledWith({ hold: null, quote: unavailable });
  });

  it("when the limit was reached it says «N de N» with the limit the server sent, and lets the person continue with no hour and no charge (TAR-09)", async () => {
    const limited: VisitQuoteDto = { ...covered, status: "Unavailable", distanceKm: 0, baseFee: 0, distanceFee: 0, total: 0, reason: "LimitReached", limit: 4 };
    saveQuote(limited);
    renderStep();

    const panel = await screen.findByTestId("cita-limite");

    expect(panel).toHaveTextContent("Ya calculamos 4 direcciones");
    expect(panel).toHaveTextContent("Para cuidar el servicio, no podemos calcular otra ahora. El técnico coordinará contigo la visita, sin cita ni cobro por ahora.");
    expect(screen.getByTestId("cita-limite-conteo")).toHaveTextContent("4 de 4 direcciones calculadas");
    expect(screen.queryByTestId("cita-no-disponible")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cita-calendario")).not.toBeInTheDocument();
    expect(api.quoteVisit).not.toHaveBeenCalled();
    expect(api.findSlots).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(onContinue).toHaveBeenCalledWith({ hold: null, quote: limited });
  });

  it("without a saved quote it never asks Google: it sends the person back to the location", async () => {
    window.sessionStorage.clear();
    renderStep();

    expect(await screen.findByTestId("cita-sin-calculo")).toHaveTextContent("Primero marca dónde es la visita");
    expect(screen.getByTestId("cita-cambiar-ubicacion")).toHaveAttribute("href", "/reparar/ubicacion");
    expect(api.quoteVisit).not.toHaveBeenCalled();
    expect(api.findSlots).not.toHaveBeenCalled();
  });

  it("when loading fails it shows the message and «Reintentar» tries again", async () => {
    api.findSlots.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo."));
    renderStep();

    expect(await screen.findByTestId("cita-error-carga")).toHaveTextContent("No hay conexión");
    await userEvent.click(screen.getByTestId("cita-reintentar"));

    expect(await ready()).toBeInTheDocument();
  });
});

describe("AppointmentStep — compra de equipos (021)", () => {
  const items = [{ productId: "p1", quantity: 2 }];
  // La ubicación de la compra guarda su cálculo aparte, con el propósito «Equipment».
  beforeEach(() => storeQuote(LAT, LON, covered, "Equipment"));
  // La instalación de dos equipos de 60 minutos dura 120: cada hora trae su fin.
  const twoHours = (): SlotsDto => ({
    status: "Covered",
    days: DATES.map((date) => ({ date, slots: date === "2026-12-23" ? [{ start: "08:00", end: "10:00" }, { start: "11:00", end: "13:00" }] : [] })),
  });
  const renderEquipment = () =>
    render(<AppointmentStep latitude={18.4861} longitude={-69.8312} items={items} kind="equipment" locationHref="/comprar/ubicacion" onContinue={onContinue} />);

  it("asks for the hours and holds the hour with the cart, so the server sizes the appointment (EQU-04)", async () => {
    api.findSlots.mockResolvedValue(twoHours());
    api.holdSlot.mockResolvedValue({ ...hold("2026-12-23", "11:00"), end: "13:00" });
    renderEquipment();
    await ready();

    expect(api.findSlots).toHaveBeenCalledWith(18.4861, -69.8312, items);
    await userEvent.click(screen.getByTestId("cita-hora-11:00"));
    expect(api.holdSlot).toHaveBeenCalledWith(18.4861, -69.8312, "2026-12-23", "11:00", undefined, items);
  });

  it("says how long the installation takes, from the hours the server returned", async () => {
    api.findSlots.mockResolvedValue(twoHours());
    renderEquipment();
    await ready();

    expect(screen.getByTestId("cita-duracion")).toHaveTextContent("2 h");
  });

  it("shows no fee at all: no base fee, no distance fee and no visit total", async () => {
    api.findSlots.mockResolvedValue(twoHours());
    renderEquipment();
    await ready();

    expect(screen.queryByTestId("cita-cobro-distancia")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cita-cobro-base")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cita-cobro-total")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cita-cobro")).not.toBeInTheDocument();
    expect(screen.queryByText(/RD\$|tarifa/i)).not.toBeInTheDocument();
  });

  it("continues with the held hour", async () => {
    api.findSlots.mockResolvedValue(twoHours());
    const held = { ...hold("2026-12-23", "08:00"), end: "10:00" };
    api.holdSlot.mockResolvedValue(held);
    renderEquipment();
    await ready();
    await userEvent.click(screen.getByTestId("cita-hora-08:00"));
    await userEvent.click(screen.getByTestId("cita-continuar"));

    expect(onContinue).toHaveBeenCalledWith({ hold: held, quote: covered });
  });

  it("offers to change the location in the purchase flow", async () => {
    api.findSlots.mockResolvedValue({ status: "OutOfZone", days: [] });
    storeQuote(LAT, LON, { ...covered, status: "OutOfZone" }, "Equipment");
    renderEquipment();

    expect(await screen.findByTestId("cita-cambiar-ubicacion")).toHaveAttribute("href", "/comprar/ubicacion");
  });

  it("keeps the repair behavior: without a cart it asks for the plain hours and shows the base fee", async () => {
    renderStep();
    await ready();

    expect(api.findSlots).toHaveBeenCalledWith(18.4861, -69.8312);
    expect(screen.getByTestId("cita-cobro-base")).toBeInTheDocument();
    expect(screen.queryByTestId("cita-duracion")).not.toBeInTheDocument();
  });
});
