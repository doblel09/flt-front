import { describe, expect, it } from "vitest";
import { installText, money } from "./format";

describe("catalog format", () => {
  it("writes the price in Dominican pesos, with cents only when there are some", () => {
    expect(money(6500)).toBe("RD$6,500");
    expect(money(1200.5)).toBe("RD$1,200.5");
  });

  it("does not write «0 min» when the installation time is not defined", () => {
    expect(installText(0)).toBeNull();
    expect(installText(60)).toBe("60 min");
  });
});
