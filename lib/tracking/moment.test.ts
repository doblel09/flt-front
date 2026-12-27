import { describe, expect, it } from "vitest";
import { momentText } from "./moment";

describe("momentText", () => {
  it("shows Santo Domingo time", () => {
    expect(momentText("2026-12-22T20:10:00Z")).toBe("Martes 22, 4:10 p. m.");
    expect(momentText("2026-12-23T15:00:00Z")).toBe("Miércoles 23, 11:00 a. m.");
  });
  it("crosses midnight backwards and handles noon and midnight", () => {
    expect(momentText("2026-12-23T02:30:00Z")).toBe("Martes 22, 10:30 p. m.");
    expect(momentText("2026-12-23T16:00:00Z")).toBe("Miércoles 23, 12:00 p. m.");
    expect(momentText("2026-12-23T04:05:00Z")).toBe("Miércoles 23, 12:05 a. m.");
  });
});
