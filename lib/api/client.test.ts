import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, getHealth } from "./client";

function respond(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })));
}

afterEach(() => vi.unstubAllGlobals());

describe("getHealth", () => {
  it("returns the HealthDto on 200", async () => {
    respond(200, { status: "ok", santoDomingoTime: "2026-03-10T11:00:00-04:00" });
    await expect(getHealth()).resolves.toEqual({ status: "ok", santoDomingoTime: "2026-03-10T11:00:00-04:00" });
  });

  it("throws ApiError with the API's code and message on 503", async () => {
    respond(503, { code: "BASE_DATOS_NO_DISPONIBLE", message: "El servicio no está disponible por ahora." });
    await expect(getHealth()).rejects.toMatchObject({
      name: "ApiError",
      code: "BASE_DATOS_NO_DISPONIBLE",
      message: "El servicio no está disponible por ahora.",
    });
  });

  it("throws ApiError with a Spanish message when the API does not answer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const error = await getHealth().catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe("SIN_CONEXION");
    expect(error.message).toMatch(/conexión/i);
  });
});
