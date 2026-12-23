import { describe, expect, it } from "vitest";
import { attemptsLabel, formatLastAttempt, templateLabel } from "./format";

// 2026-03-10 20:32 UTC = 4:32 p. m. en Santo Domingo (UTC-4, sin horario de verano).
const NOW = new Date("2026-03-10T21:00:00Z");

describe("formatLastAttempt", () => {
  it("says «Hoy» for the same day in Santo Domingo, on a 12-hour clock", () => {
    expect(formatLastAttempt("2026-03-10T20:32:00Z", NOW)).toBe("Hoy, 4:32 p. m.");
  });

  it("says «Ayer» for the previous day in Santo Domingo", () => {
    expect(formatLastAttempt("2026-03-09T22:05:00Z", NOW)).toBe("Ayer, 6:05 p. m.");
  });

  it("uses the date for anything older", () => {
    expect(formatLastAttempt("2026-03-07T16:00:00Z", NOW)).toBe("7 de marzo, 12:00 p. m.");
  });

  it("adds the year when it is not the current one", () => {
    expect(formatLastAttempt("2025-12-31T05:09:00Z", NOW)).toBe("31 de diciembre de 2025, 1:09 a. m.");
  });

  it("decides «hoy» by Santo Domingo's day, not UTC's", () => {
    // 01:30 UTC del 11 es todavía el 10 (9:30 p. m.) en Santo Domingo.
    const lateNow = new Date("2026-03-11T01:30:00Z");
    expect(formatLastAttempt("2026-03-10T20:32:00Z", lateNow)).toBe("Hoy, 4:32 p. m.");
  });

  it("shows midnight and noon as 12", () => {
    expect(formatLastAttempt("2026-03-10T04:00:00Z", NOW)).toBe("Hoy, 12:00 a. m.");
    expect(formatLastAttempt("2026-03-10T16:00:00Z", NOW)).toBe("Hoy, 12:00 p. m.");
  });

  it("does not depend on the computer's own time zone", () => {
    const original = process.env.TZ;
    process.env.TZ = "Asia/Tokyo";
    try {
      expect(formatLastAttempt("2026-03-10T20:32:00Z", NOW)).toBe("Hoy, 4:32 p. m.");
    } finally {
      process.env.TZ = original;
    }
  });
});

describe("templateLabel", () => {
  it("names each template in Spanish", () => {
    expect(templateLabel("CreatePassword")).toBe("Crear contraseña");
    expect(templateLabel("PasswordChanged")).toBe("Contraseña cambiada");
  });

  it("falls back to a generic name for a template this screen does not know yet", () => {
    expect(templateLabel("OrderReceived")).toBe("Correo");
  });
});

describe("attemptsLabel", () => {
  it("pluralises", () => {
    expect(attemptsLabel(1)).toBe("1 intento");
    expect(attemptsLabel(6)).toBe("6 intentos");
  });
});
