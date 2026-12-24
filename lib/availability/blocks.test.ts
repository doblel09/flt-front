import { describe, expect, it } from "vitest";
import { cellLabel, checkBlocks, clock12, dayLabel, dayName, daysInRange, describeBlocks, longDate, monthsLabel, optionLabel, timeLabel } from "./blocks";

const b = (start: string, end: string) => ({ start, end });

describe("checkBlocks", () => {
  it("accepts none, several, and blocks that touch", () => {
    expect(checkBlocks([])).toBe("none");
    expect(checkBlocks([b("08:00", "12:00"), b("13:00", "17:00")])).toBe("none");
    expect(checkBlocks([b("08:00", "12:00"), b("12:00", "17:00")])).toBe("none");
  });

  it("rejects an end that is not after the start, before looking for overlaps", () => {
    expect(checkBlocks([b("12:00", "12:00")])).toBe("end-not-after-start");
    expect(checkBlocks([b("15:00", "03:00")])).toBe("end-not-after-start");
    expect(checkBlocks([b("08:00", "12:00"), b("11:00", "11:00")])).toBe("end-not-after-start");
  });

  it("rejects overlaps in any order, including one inside the other", () => {
    expect(checkBlocks([b("08:00", "12:00"), b("11:00", "15:00")])).toBe("overlap");
    expect(checkBlocks([b("11:00", "15:00"), b("08:00", "12:00")])).toBe("overlap");
    expect(checkBlocks([b("08:00", "17:00"), b("10:00", "11:00")])).toBe("overlap");
  });

  it("rejects a time that is missing", () => {
    expect(checkBlocks([b("", "12:00")])).toBe("empty");
  });
});

describe("formatting", () => {
  it("writes hours in 12 hours like the design", () => {
    expect(clock12("08:00")).toBe("8:00");
    expect(clock12("17:00")).toBe("5:00");
    expect(clock12("12:00")).toBe("12:00");
    expect(clock12("00:30")).toBe("12:30");
  });

  it("describes the blocks of a day, or «Cerrado»", () => {
    expect(describeBlocks([])).toBe("Cerrado");
    expect(describeBlocks([b("08:00", "17:00")])).toBe("8:00 a 5:00");
    expect(describeBlocks([b("08:00", "12:00"), b("13:00", "17:00")])).toBe("8:00 a 12:00 · 1:00 a 5:00");
  });

  it("names a day by the date it says, whatever the time zone", () => {
    expect(dayLabel("2026-12-22")).toBe("Mar 22");
    expect(dayLabel("2027-01-03")).toBe("Dom 3");
    expect(longDate("2026-12-22")).toBe("22 de diciembre");
    expect(optionLabel("2027-01-04")).toBe("Lun 4 de ene.");
    expect(cellLabel("2026-12-22")).toBe("Mar 22");
    expect(cellLabel("2027-01-01")).toBe("Vie 1 ene"); // el día 1 lleva el mes, como el diseño
  });

  it("finds the days of a range that fall on the chosen weekdays", () => {
    const days = ["2026-12-27", "2026-12-28", "2026-12-29", "2027-01-03", "2027-01-04"].map((date) => ({ date }));

    expect(daysInRange(days, "2026-12-28", "2027-01-04", new Set([1, 2, 3, 4, 5, 6]))).toEqual(["2026-12-28", "2026-12-29", "2027-01-04"]);
    expect(daysInRange(days, "2026-12-28", "2027-01-04", new Set())).toEqual([]);
  });
});

describe("labels for choosing an appointment", () => {
  it("writes the hour like the design", () => {
    expect(timeLabel("08:00")).toBe("8:00 a. m.");
    expect(timeLabel("11:30")).toBe("11:30 a. m.");
    expect(timeLabel("12:00")).toBe("12:00 p. m.");
    expect(timeLabel("14:00")).toBe("2:00 p. m.");
  });

  it("names the day and the months", () => {
    expect(dayName("2026-12-23")).toBe("miércoles 23");
    expect(monthsLabel(["2026-12-28", "2027-01-04"])).toBe("Diciembre y enero");
    expect(monthsLabel(["2026-03-10", "2026-03-23"])).toBe("Marzo");
  });
});
