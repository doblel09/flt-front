import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

describe("next.config: cabeceras en toda página (END-05)", () => {
  it("aplica las cuatro cabeceras a todas las rutas", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    expect(rules[0].headers.map((h) => h.key).sort()).toEqual(["Content-Security-Policy", "Referrer-Policy", "X-Content-Type-Options", "X-Frame-Options"]);
  });

  it("la política de la configuración incluye la API, el almacenamiento y las teselas", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const policy = rules[0].headers.find((h) => h.key === "Content-Security-Policy")!.value;
    expect(policy).toContain(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080");
    expect(policy).toContain(process.env.STORAGE_PUBLIC_ORIGIN ?? "http://localhost:3900");
    expect(policy).toContain("https://tile.openstreetmap.org");
    expect(policy).toContain("frame-ancestors 'none'");
  });
});
