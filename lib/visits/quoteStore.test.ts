import { beforeEach, describe, expect, it } from "vitest";
import type { VisitQuoteDto } from "@/lib/api/types";
import { getStoredQuote, storeQuote } from "./quoteStore";

const quote: VisitQuoteDto = { status: "Covered", distanceKm: 8.4, baseFee: 1000, distanceFee: 420, total: 1420, coverageKm: 15, whatsApp: null };

beforeEach(() => window.sessionStorage.clear());

describe("quoteStore (TAR-08)", () => {
  it("returns nothing for a point that was never calculated", () => {
    expect(getStoredQuote(18.4861, -69.8312)).toBeNull();
  });

  it("keeps the quote by point rounded to 4 decimals", () => {
    storeQuote(18.48612, -69.83118, quote);

    expect(getStoredQuote(18.4861, -69.8312)).toEqual(quote);
    expect(getStoredQuote(18.48614, -69.83124)).toEqual(quote);
    expect(getStoredQuote(18.4862, -69.8312)).toBeNull();
  });

  it("keeps an equipment quote apart from a repair quote of the same point", () => {
    const free: VisitQuoteDto = { ...quote, baseFee: 0, distanceFee: 0, total: 0 };
    storeQuote(18.4861, -69.8312, quote);
    expect(getStoredQuote(18.4861, -69.8312, "Equipment")).toBeNull();

    storeQuote(18.4861, -69.8312, free, "Equipment");
    expect(getStoredQuote(18.4861, -69.8312, "Equipment")).toEqual(free);
    expect(getStoredQuote(18.4861, -69.8312)).toEqual(quote);
  });

  it("ignores a damaged value", () => {
    window.sessionStorage.setItem("flt-visit-quote:18.4861,-69.8312", "{no es json");

    expect(getStoredQuote(18.4861, -69.8312)).toBeNull();
  });
});
