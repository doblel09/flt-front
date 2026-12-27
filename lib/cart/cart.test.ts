import { beforeEach, describe, expect, it } from "vitest";
import { addToCart, cartCount, cartSignature, clearCart, clearElectronicsCart, linesOf, readCart, removeFromCart, setQuantity } from "./cart";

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

  // 025: cada línea lleva su clase (equipo o electrónico).
  it("keeps the class of each line: a line without class is an equipment and an electronic says so", () => {
    addToCart("e1", 2);
    addToCart("t1", 1, "electronics");
    expect(readCart()).toEqual([{ id: "e1", quantity: 2 }, { id: "t1", quantity: 1, kind: "electronics" }]);
    expect(linesOf(readCart(), "equipment")).toEqual([{ id: "e1", quantity: 2 }]);
    expect(linesOf(readCart(), "electronics")).toEqual([{ id: "t1", quantity: 1, kind: "electronics" }]);
    expect(cartCount(readCart())).toBe(3);
  });

  it("reads silently what was saved before the electronics existed: every old line is an equipment", () => {
    window.localStorage.setItem("flt-cart", JSON.stringify([{ id: "old", quantity: 3 }]));
    expect(linesOf(readCart(), "equipment")).toEqual([{ id: "old", quantity: 3 }]);
    expect(linesOf(readCart(), "electronics")).toEqual([]);
    addToCart("t1", 1, "electronics");
    expect(readCart()).toHaveLength(2);
  });

  it("changing the quantity or adding more of an electronic keeps its class", () => {
    addToCart("t1", 2, "electronics");
    addToCart("t1", 3, "electronics");
    expect(setQuantity("t1", 4)).toEqual([{ id: "t1", quantity: 4, kind: "electronics" }]);
  });

  it("ignores any class that is not «electronics» when reading a tampered cart", () => {
    window.localStorage.setItem("flt-cart", JSON.stringify([{ id: "a", quantity: 1, kind: "otra" }]));
    expect(readCart()).toEqual([{ id: "a", quantity: 1 }]);
  });

  it("each purchase empties only its own class", () => {
    addToCart("e1", 1);
    addToCart("t1", 1, "electronics");
    expect(clearCart()).toEqual([{ id: "t1", quantity: 1, kind: "electronics" }]);
    addToCart("e2", 1);
    expect(clearElectronicsCart()).toEqual([{ id: "e2", quantity: 1 }]);
  });
});
