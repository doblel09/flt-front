import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, obtenerSalud } from "./cliente";

function responder(status: number, cuerpo: unknown) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  })));
}

afterEach(() => vi.unstubAllGlobals());

describe("obtenerSalud", () => {
  it("devuelve el SaludDto con 200", async () => {
    responder(200, { estado: "ok", horaSantoDomingo: "2026-03-10T11:00:00-04:00" });
    await expect(obtenerSalud()).resolves.toEqual({ estado: "ok", horaSantoDomingo: "2026-03-10T11:00:00-04:00" });
  });

  it("con 503 lanza ApiError con el código y el mensaje de la API", async () => {
    responder(503, { codigo: "BASE_DATOS_NO_DISPONIBLE", mensaje: "El servicio no está disponible por ahora." });
    await expect(obtenerSalud()).rejects.toMatchObject({
      name: "ApiError",
      codigo: "BASE_DATOS_NO_DISPONIBLE",
      mensaje: "El servicio no está disponible por ahora.",
    });
  });

  it("si la API no responde lanza ApiError con un mensaje en español", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const error = await obtenerSalud().catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.codigo).toBe("SIN_CONEXION");
    expect(error.mensaje).toMatch(/conexión/i);
  });
});
