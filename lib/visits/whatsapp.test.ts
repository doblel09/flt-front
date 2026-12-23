import { describe, expect, it } from "vitest";
import { whatsAppLink } from "./whatsapp";

describe("whatsAppLink", () => {
  it("uses only the digits of the number and carries the service and the location", () => {
    const link = whatsAppLink("+1 (809) 555-0100", 18.4861, -69.8312)!;

    expect(link.startsWith("https://wa.me/18095550100?text=")).toBe(true);
    const text = decodeURIComponent(link.split("?text=")[1]);
    expect(text).toContain("reparación");
    expect(text).toContain("https://www.google.com/maps?q=18.4861,-69.8312");
  });

  it("has no link when the business has not written a number", () => {
    expect(whatsAppLink(null, 18.4, -69.8)).toBeNull();
    expect(whatsAppLink("", 18.4, -69.8)).toBeNull();
    expect(whatsAppLink("  ", 18.4, -69.8)).toBeNull();
    expect(whatsAppLink("abc", 18.4, -69.8)).toBeNull();
  });
});
