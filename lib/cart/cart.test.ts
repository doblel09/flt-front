import { beforeEach, describe, expect, it } from "vitest";
import { addToCart, cartCount, readCart } from "./cart";

beforeEach(() => window.localStorage.clear());

describe("cart", () => {
  it("starts empty", () => {
    expect(readCart()).toEqual([]);
    expect(cartCount(readCart())).toBe(0);
  });

  it("stores the id and the quantity in the browser", () => {
    addToCart("p1", 2);
    expect(JSON.parse(window.localStorage.getItem("flt-cart")!)).toEqual([{ id: "p1", quantity: 2 }]);
    expect(cartCount(readCart())).toBe(2);
  });

  it("adds up the quantity of the same product without going over 10", () => {
    addToCart("p1", 6);
    addToCart("p1", 7);
    expect(readCart()).toEqual([{ id: "p1", quantity: 10 }]);
  });

  it("limits a tampered cart to 10 per product and merges repeated products", () => {
    window.localStorage.setItem("flt-cart", JSON.stringify([{ id: "p1", quantity: 9999 }, { id: "p2", quantity: 4 }, { id: "p2", quantity: 3 }]));
    expect(readCart()).toEqual([{ id: "p1", quantity: 10 }, { id: "p2", quantity: 7 }]);
    expect(cartCount(readCart())).toBe(17);
  });

  it("ignores a damaged cart", () => {
    window.localStorage.setItem("flt-cart", "{no es json");
    expect(readCart()).toEqual([]);
  });
});
