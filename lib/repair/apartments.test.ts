import { describe, expect, it } from "vitest";
import { apartmentError, parseApartments } from "./apartments";

describe("apartments (CAP-01, CAP-05)", () => {
  it("empty is valid and means «sin dato»", () => {
    expect(apartmentError("")).toBeUndefined();
    expect(apartmentError("   ")).toBeUndefined();
    expect(parseApartments("")).toBeNull();
  });

  it("accepts whole numbers from 1 to 999", () => {
    for (const ok of ["1", "24", "999", " 60 "]) expect(apartmentError(ok)).toBeUndefined();
    expect(parseApartments(" 60 ")).toBe(60);
  });

  it("rejects 0, 1000, negatives, decimals and text with the approved message", () => {
    for (const bad of ["0", "1000", "-3", "2.5", "abc", "12000"]) expect(apartmentError(bad)).toBe("Escribe un número entre 1 y 999.");
  });
});
