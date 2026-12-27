import { describe, expect, it } from "vitest";
import { pickupMapLink } from "./mapLink";

describe("pickupMapLink (TIE-08)", () => {
  it("builds the exact Google Maps link from valid numbers", () => {
    expect(pickupMapLink(18.4861, -69.8312)).toBe("https://www.google.com/maps/search/?api=1&query=18.4861,-69.8312");
    expect(pickupMapLink(90, 180)).toBe("https://www.google.com/maps/search/?api=1&query=90,180");
  });

  it.each([
    [null, null],
    [18.4, null],
    [null, -69.8],
    [undefined, undefined],
    [Number.NaN, -69.8],
    [18.4, Number.POSITIVE_INFINITY],
    [90.1, 0],
    [0, -180.1],
    ["18.4&x=1" as unknown as number, -69.8],
  ])("gives no link for %s, %s", (latitude, longitude) => {
    expect(pickupMapLink(latitude, longitude)).toBeNull();
  });
});
