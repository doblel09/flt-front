import { beforeEach, describe, expect, it } from "vitest";
import { addToCart, cartCount, cartSignature, clearCart, readCart, removeFromCart, setQuantity } from "./cart";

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

  it("changes the quantity of a line between 1 and 10", () => {
    addToCart("p1", 2);
    expect(setQuantity("p1", 5)).toEqual([{ id: "p1", quantity: 5 }]);
    expect(setQuantity("p1", 0)).toEqual([{ id: "p1", quantity: 1 }]);
    expect(setQuantity("p1", 99)).toEqual([{ id: "p1", quantity: 10 }]);
    expect(setQuantity("otro", 3)).toEqual([{ id: "p1", quantity: 10 }]);
  });

  it("removes a line and empties the cart", () => {
    addToCart("p1", 1);
    addToCart("p2", 2);
    expect(removeFromCart("p1")).toEqual([{ id: "p2", quantity: 2 }]);
    expect(clearCart()).toEqual([]);
    expect(window.localStorage.getItem("flt-cart")).toBe("[]");
  });

  it("gives the same signature to the same content in any order, and another when it changes", () => {
    expect(cartSignature([{ id: "b", quantity: 1 }, { id: "a", quantity: 2 }])).toBe(cartSignature([{ id: "a", quantity: 2 }, { id: "b", quantity: 1 }]));
    expect(cartSignature([{ id: "a", quantity: 2 }])).not.toBe(cartSignature([{ id: "a", quantity: 3 }]));
  });
});
