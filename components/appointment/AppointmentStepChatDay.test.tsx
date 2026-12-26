import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HoldDto, SlotsDto, VisitQuoteDto } from "@/lib/api/types";
import { storeQuote } from "@/lib/visits/quoteStore";
import { AppointmentStep } from "./AppointmentStep";

const api = vi.hoisted(() => ({ findSlots: vi.fn(), holdSlot: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const DATES = ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"];
const slot = (start: string) => ({ start, end: `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00` });
const covered: VisitQuoteDto = { status: "Covered", distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null, reason: null, limit: null };
const slots = (withHours: Record<string, string[]>): SlotsDto => ({ status: "Covered", days: DATES.map((date) => ({ date, slots: (withHours[date] ?? []).map(slot) })) });
const hold = (date: string, start: string): HoldDto => ({ id: "h1", date, start, end: slot(start).end, expiresAt: "2026-12-22T15:10:00Z" });
const onContinue = vi.fn();

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  onContinue.mockReset();
  window.sessionStorage.clear();
  storeQuote(18.4861, -69.8312, covered);
});
afterEach(() => vi.restoreAllMocks());

const renderStep = (props: Partial<React.ComponentProps<typeof AppointmentStep>> = {}) =>
  render(<AppointmentStep latitude={18.4861} longitude={-69.8312} onContinue={onContinue} {...props} />);

describe("AppointmentStep con el día del chat (BOR-11)", () => {
  it("opens on the day chosen in the chat when it still has hours, marks it and shows its legend", async () => {
    api.findSlots.mockResolvedValue(slots({ "2026-12-23": ["08:00", "11:00"], "2026-12-24": ["09:00"] }));
    renderStep({ preferredDate: "2026-12-24" });

    expect(await screen.findByTestId("cita-horas-titulo")).toHaveTextContent("Horas para el jueves 24");
    expect(screen.getByTestId("cita-dia-2026-12-24")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("cita-dia-2026-12-24")).toHaveAttribute("data-chat-day", "true");
    expect(screen.getByTestId("cita-leyenda-dia-chat")).toHaveTextContent("Día que elegiste en el chat");
    expect(screen.queryByTestId("cita-dia-chat-sin-horas")).not.toBeInTheDocument();
  });

  it("when the chat day has no hours it says so, picks no day and still lets the customer choose another", async () => {
    api.findSlots.mockResolvedValue(slots({ "2026-12-23": ["08:00", "11:00"] }));
    renderStep({ preferredDate: "2026-12-24" });

    expect(await screen.findByTestId("cita-dia-chat-sin-horas")).toHaveTextContent("El día que elegiste en el chat ya no tiene horas");
    expect(screen.getByTestId("cita-dia-chat-sin-horas")).toHaveTextContent("Elige otro de los días disponibles.");
    expect(screen.getByTestId("cita-elige-dia")).toHaveTextContent("Elige un día para ver las horas.");
    expect(screen.queryByTestId("cita-horas-titulo")).not.toBeInTheDocument();
    expect(screen.getByTestId("cita-continuar")).toBeDisabled();

    await userEvent.click(screen.getByTestId("cita-dia-2026-12-23"));
    expect(screen.getByTestId("cita-horas-titulo")).toHaveTextContent("Horas para el miércoles 23");
  });

  it("without a chat day it behaves as always: the first day with hours is open and there is no notice", async () => {
    api.findSlots.mockResolvedValue(slots({ "2026-12-23": ["08:00"] }));
    renderStep();

    expect(await screen.findByTestId("cita-horas-titulo")).toHaveTextContent("Horas para el miércoles 23");
    expect(screen.queryByTestId("cita-dia-chat-sin-horas")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cita-leyenda-dia-chat")).not.toBeInTheDocument();
  });

  it("puts what the page adds (payment, terms) before the button, uses its label and sends the chosen hold", async () => {
    api.findSlots.mockResolvedValue(slots({ "2026-12-24": ["09:00"] }));
    api.holdSlot.mockResolvedValue(hold("2026-12-24", "09:00"));
    renderStep({ preferredDate: "2026-12-24", extra: <p data-testid="extra">pago y términos</p>, continueLabel: "Enviar solicitud" });

    await userEvent.click(await screen.findByTestId("cita-hora-09:00"));

    expect(screen.getByTestId("extra")).toBeInTheDocument();
    expect(screen.getByTestId("cita-continuar")).toHaveTextContent("Enviar solicitud");
    await userEvent.click(screen.getByTestId("cita-continuar"));
    expect(onContinue).toHaveBeenCalledWith({ hold: hold("2026-12-24", "09:00"), quote: covered });
  });

  it("«Cambiar» calls the page instead of navigating when the location lives on the same screen", async () => {
    api.findSlots.mockResolvedValue(slots({ "2026-12-24": ["09:00"] }));
    const onChangeLocation = vi.fn();
    renderStep({ onChangeLocation });

    await userEvent.click(await screen.findByTestId("cita-cambiar-ubicacion"));

    expect(onChangeLocation).toHaveBeenCalledTimes(1);
  });
});
