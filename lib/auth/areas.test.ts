import { describe, expect, it } from "vitest";
import { areasFor, canAccess } from "./areas";

describe("canAccess (refleja las reglas del backend; el servidor es quien decide)", () => {
  it.each([
    ["Administrator", "intercom", true],
    ["Administrator", "electronics", true],
    ["Technician", "intercom", true],
    ["Technician", "electronics", false],
    ["Salesperson", "intercom", false],
    ["Salesperson", "electronics", true],
  ] as const)("%s → %s: %s", (role, area, expected) => {
    expect(canAccess(role, area)).toBe(expected);
  });

  it("an unknown role reaches nothing", () => {
    expect(canAccess("Root" as never, "intercom")).toBe(false);
    expect(areasFor("Root" as never)).toEqual([]);
  });

  it("lists the areas of each role", () => {
    expect(areasFor("Technician")).toEqual(["intercom"]);
    expect(areasFor("Salesperson")).toEqual(["electronics"]);
    expect(areasFor("Administrator")).toEqual(["intercom", "electronics"]);
  });
});
