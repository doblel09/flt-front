import { describe, expect, it } from "vitest";
import { pageSubject, siteWhatsAppLink } from "./whatsapp";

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
