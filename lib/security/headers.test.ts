import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, originOf, resolveOrigins, securityHeaders } from "./headers";

const ORIGINS = { api: "https://api.ejemplo.test", storage: "https://archivos.ejemplo.test" };

const directive = (policy: string, name: string) =>
  policy
    .split(";")
    .map((d) => d.trim())
    .find((d) => d === name || d.startsWith(`${name} `)) ?? "";

describe("política de contenido (END-05)", () => {
  const policy = buildContentSecurityPolicy({ ...ORIGINS, development: false });

  it("incluye la API en connect-src y el almacenamiento de fotos en img-src", () => {
    expect(directive(policy, "connect-src")).toContain("https://api.ejemplo.test");
    expect(directive(policy, "img-src")).toContain("https://archivos.ejemplo.test");
  });

  it("incluye las teselas de OpenStreetMap (con y sin subdominio) y las imágenes locales de Leaflet y de las vistas previas", () => {
    const img = directive(policy, "img-src");
    expect(img).toContain("https://tile.openstreetmap.org");
    expect(img).toContain("https://*.tile.openstreetmap.org");
    expect(img).toContain("data:");
    expect(img).toContain("blob:");
    expect(img).toContain("'self'");
  });

  it("no permite que la página se meta en un marco", () => {
    expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(policy, "frame-src")).toBe("frame-src 'none'");
    expect(directive(policy, "object-src")).toBe("object-src 'none'");
  });

  it("fija base y formularios al propio sitio", () => {
    expect(directive(policy, "base-uri")).toBe("base-uri 'self'");
    expect(directive(policy, "form-action")).toBe("form-action 'self'");
  });

  it("en producción no permite eval ni comodines en script-src", () => {
    const script = directive(policy, "script-src");
    expect(script).not.toContain("'unsafe-eval'");
    expect(script).not.toMatch(/(^|\s)\*(\s|$)/);
    expect(script).not.toMatch(/https?:\/?\/?\*|\*\./);
    expect(script).not.toContain("data:");
    expect(script).not.toContain("http:");
    expect(script).toContain("'self'");
  });

  it("default-src es solo el propio sitio y ninguna directiva abre todo", () => {
    expect(directive(policy, "default-src")).toBe("default-src 'self'");
    for (const part of policy.split(";").map((d) => d.trim())) expect(part.split(" ").slice(1)).not.toContain("*");
  });

  it("solo en desarrollo permite eval y la conexión de recarga en vivo", () => {
    const dev = buildContentSecurityPolicy({ ...ORIGINS, development: true });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "connect-src")).toContain("ws:");
    expect(directive(policy, "connect-src")).not.toContain("ws:");
  });

  it("sin API o almacenamiento propios (todo por el mismo origen) no deja huecos ni duplicados", () => {
    const same = buildContentSecurityPolicy({ api: null, storage: null, development: false });
    expect(directive(same, "connect-src")).toBe("connect-src 'self'");
    expect(directive(same, "img-src")).not.toContain("null");
    expect(same).not.toContain("  ");
    expect(same).not.toContain("\n");
  });
});

describe("orígenes de la política", () => {
  it("toma solo el origen (esquema, servidor y puerto) de una URL", () => {
    expect(originOf("https://api.ejemplo.test/v1/x?y=1")).toBe("https://api.ejemplo.test");
    expect(originOf("http://localhost:5080/")).toBe("http://localhost:5080");
  });

  it("una URL vacía, relativa o con un esquema raro no agrega nada", () => {
    expect(originOf("")).toBeNull();
    expect(originOf(undefined)).toBeNull();
    expect(originOf("/v1")).toBeNull();
    expect(originOf("javascript:alert(1)")).toBeNull();
  });

  it("usa la misma variable que el cliente de la API (NEXT_PUBLIC_API_URL) y, sin valores, los de desarrollo local", () => {
    expect(resolveOrigins({})).toEqual({ api: "http://localhost:5080", storage: "http://localhost:3900" });
    expect(resolveOrigins({ NEXT_PUBLIC_API_URL: "https://api.ejemplo.test", STORAGE_PUBLIC_ORIGIN: "https://archivos.ejemplo.test/" })).toEqual(ORIGINS);
  });

  it("una variable vacía cuenta como no definida", () => {
    expect(resolveOrigins({ NEXT_PUBLIC_API_URL: "", STORAGE_PUBLIC_ORIGIN: "" })).toEqual({ api: "http://localhost:5080", storage: "http://localhost:3900" });
  });
});

describe("cabeceras de seguridad de la web (END-05)", () => {
  const headers = securityHeaders({ NEXT_PUBLIC_API_URL: "https://api.ejemplo.test", STORAGE_PUBLIC_ORIGIN: "https://archivos.ejemplo.test" }, false);
  const value = (key: string) => headers.find((h) => h.key === key)?.value;

  it("lleva las cuatro cabeceras con sus valores", () => {
    expect(value("X-Frame-Options")).toBe("DENY");
    expect(value("X-Content-Type-Options")).toBe("nosniff");
    expect(value("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(value("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(headers.map((h) => h.key).sort()).toEqual(["Content-Security-Policy", "Referrer-Policy", "X-Content-Type-Options", "X-Frame-Options"]);
  });
});
