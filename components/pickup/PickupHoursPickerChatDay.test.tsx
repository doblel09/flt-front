import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PickupHoursPicker } from "./PickupHoursPicker";

const state = { kind: "ready" as const, days: [{ date: "2026-12-23", slots: [{ start: "10:00", end: "11:00" }] }, { date: "2026-12-24", slots: [{ start: "15:00", end: "16:00" }] }] };
const props = { prefix: "completar", state, date: "2026-12-24", start: "", onDate: vi.fn(), onStart: vi.fn(), onReload: vi.fn() };

describe("PickupHoursPicker con el día del chat (BOR-11)", () => {
  it("marks the day chosen in the chat and explains the mark", () => {
    render(<PickupHoursPicker {...props} chatDate="2026-12-24" />);

    expect(screen.getByTestId("completar-dia-2026-12-24")).toHaveAttribute("data-chat-day", "true");
    expect(screen.getByTestId("completar-dia-2026-12-23")).not.toHaveAttribute("data-chat-day");
    expect(screen.getByTestId("completar-leyenda-dia-chat")).toHaveTextContent("Día que elegiste en el chat");
  });

  it("without a chat day, or when that day is gone, shows no mark", () => {
    const { rerender } = render(<PickupHoursPicker {...props} />);
    expect(screen.queryByTestId("completar-leyenda-dia-chat")).not.toBeInTheDocument();

    rerender(<PickupHoursPicker {...props} chatDate="2026-12-30" />);
    expect(screen.queryByTestId("completar-leyenda-dia-chat")).not.toBeInTheDocument();
  });
});
