import { describe, expect, it } from "vitest";
import { otherPickupPointMessage, pageSubject, siteWhatsAppLink, whatsAppTextLink } from "./whatsapp";

describe("whatsAppTextLink (texto propio, sin el saludo del sitio)", () => {
  it("encodes the text as it is and uses only the digits of the number", () => {
    const link = whatsAppTextLink("+1 (829) 555-0100", "Hola, ¿qué tal? Quiero 2 & 3.")!;

    expect(link.startsWith("https://wa.me/18295550100?text=")).toBe(true);
    expect(decodeURIComponent(link.split("?text=")[1])).toBe("Hola, ¿qué tal? Quiero 2 & 3.");
    expect(link.split("?text=")[1]).not.toMatch(/[ &¿é]/);
  });

  it("has no link without a number", () => {
    expect(whatsAppTextLink("", "Hola")).toBeNull();
    expect(whatsAppTextLink(null, "Hola")).toBeNull();
  });
});

describe("otherPickupPointMessage (TIE-09)", () => {
  it("greets once and lists the equipment with quantities, without prices", () => {
    const text = otherPickupPointMessage([{ name: "Laptop A", quantity: 2 }, { name: "Consola B", quantity: 1 }]);

    expect(text).toBe("Hola, quiero recoger mi pedido de electrónicos en otro punto de encuentro. Equipos: 2 × Laptop A; 1 × Consola B.");
    expect(text.match(/Hola/g)).toHaveLength(1);
    expect(text).not.toMatch(/RD\$|\d,\d{3}/);
  });

  it("is only the request when there are no names to list", () => {
    expect(otherPickupPointMessage([])).toBe("Hola, quiero recoger mi pedido de electrónicos en otro punto de encuentro.");
  });
});

describe("pageSubject", () => {
  it("names each customer page", () => {
    expect(pageSubject("/")).toBe("la página de inicio");
    expect(pageSubject("/nosotros")).toBe("la página Nosotros");
    expect(pageSubject("/contacto")).toBe("la página de contacto");
    expect(pageSubject("/terminos")).toBe("los términos y el uso de datos");
    expect(pageSubject("/equipos")).toBe("el catálogo de equipos");
    expect(pageSubject("/equipos/abc")).toBe("el catálogo de equipos");
    expect(pageSubject("/reparar")).toBe("la solicitud de reparación");
    expect(pageSubject("/reparar/cita")).toBe("la solicitud de reparación");
    expect(pageSubject("/mi-orden/ABC123")).toBe("el seguimiento de mi orden");
  });

  it("falls back to a generic subject for an unknown page", () => {
    expect(pageSubject("/otra-cosa")).toBe("el sitio");
  });
});

describe("siteWhatsAppLink", () => {
  it("uses only the digits and mentions the page or the equipment being viewed", () => {
    const link = siteWhatsAppLink("+1 (829) 555-0100", "la página de contacto")!;

    expect(link.startsWith("https://wa.me/18295550100?text=")).toBe(true);
    expect(decodeURIComponent(link.split("?text=")[1])).toBe("Hola, estoy viendo la página de contacto en el sitio de FLT Technologies.");
  });

  it("accepts an equipment name as the subject", () => {
    const link = siteWhatsAppLink("18295550100", "el equipo Videoportero X")!;
    expect(decodeURIComponent(link.split("?text=")[1])).toContain("el equipo Videoportero X");
  });

  it("has no link without a number", () => {
    expect(siteWhatsAppLink("", "el sitio")).toBeNull();
    expect(siteWhatsAppLink(null, "el sitio")).toBeNull();
    expect(siteWhatsAppLink("abc", "el sitio")).toBeNull();
  });
});
