import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { SlotsDto, VisitQuoteDto } from "@/lib/api/types";
import { storeQuote } from "@/lib/visits/quoteStore";
import { AppointmentStep } from "./AppointmentStep";

const api = vi.hoisted(() => ({ quoteVisit: vi.fn(), findSlots: vi.fn(), holdSlot: vi.fn(), releaseHold: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const DATES = ["2026-12-22", "2026-12-23", "2026-12-24"];
const slot = (start: string) => ({ start, end: `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00` });
const covered: VisitQuoteDto = { status: "Covered", distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null, reason: null, limit: null };
const slots: SlotsDto = { status: "Covered", days: DATES.map((date) => ({ date, slots: date === "2026-12-23" ? ["08:00", "11:00"].map(slot) : [] })) };

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  window.sessionStorage.clear();
  storeQuote(18.4861, -69.8312, covered);
  api.findSlots.mockResolvedValue(slots);
});

// 028.9 (END-07): la tercera hora apartada da 429 y la pantalla muestra el mensaje aprobado, igual que el de «hora ocupada».
describe("AppointmentStep: tope de apartados (END-07)", () => {
  it("muestra el mensaje de APARTADOS_MAXIMOS, no deja continuar y conserva el cobro", async () => {
    api.holdSlot.mockRejectedValue(
      new ApiError("APARTADOS_MAXIMOS", "Ya tienes 2 horas apartadas. Termina tu solicitud con una de ellas o espera a que se libere una.", 600),
    );
    render(<AppointmentStep latitude={18.4861} longitude={-69.8312} onContinue={vi.fn()} />);
    await screen.findByTestId("cita-calendario");

    await userEvent.click(screen.getByTestId("cita-hora-11:00"));

    expect(await screen.findByTestId("cita-error")).toHaveTextContent("Ya tienes 2 horas apartadas. Termina tu solicitud con una de ellas o espera a que se libere una.");
    expect(screen.getByTestId("cita-continuar")).toBeDisabled();
    expect(screen.getByTestId("cita-cobro-total")).toHaveTextContent("RD$1,420");
  });
});
