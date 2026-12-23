import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, deliverOrder, getFailedEmails, getHealth, getUsers, requestPasswordLink, setPassword, setUserStatus, getSession, login, logout, refreshSession, uploadProof, verifyProof, verifySecondStep } from "./client";

const session = { user: { id: "1", name: "Técnico", email: "t@flt.example", role: "Technician", isActive: true }, expiresAt: "2026-03-10T11:15:00Z" };

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function stubFetch(...responses: Response[]) {
  const fetchMock = vi.fn();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const callsTo = (fetchMock: ReturnType<typeof vi.fn>, path: string) =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith(path));

afterEach(() => vi.unstubAllGlobals());

describe("getHealth", () => {
  it("returns the HealthDto from /v1/health on 200", async () => {
    const fetchMock = stubFetch(json(200, { status: "ok", santoDomingoTime: "2026-03-10T11:00:00-04:00" }));
    await expect(getHealth()).resolves.toEqual({ status: "ok", santoDomingoTime: "2026-03-10T11:00:00-04:00" });
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/health$/);
  });

  it("throws ApiError with the API's code and message on 503", async () => {
    stubFetch(json(503, { code: "BASE_DATOS_NO_DISPONIBLE", message: "El servicio no está disponible por ahora." }));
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

describe("authentication calls", () => {
  it("always sends the cookies, since the session lives in HttpOnly cookies", async () => {
    const fetchMock = stubFetch(json(200, { step: "VerifySecondStep" }));
    await login("t@flt.example", "Clave-Larga-91!");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: "include", method: "POST" });
  });

  it("login posts the credentials as JSON and returns the next step", async () => {
    const fetchMock = stubFetch(json(200, { step: "EnrollSecondStep" }));
    await expect(login("t@flt.example", "Clave-Larga-91!")).resolves.toEqual({ step: "EnrollSecondStep" });
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/auth\/login$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: "t@flt.example", password: "Clave-Larga-91!" });
  });

  it("surfaces the fixed code and the Spanish message, with no refresh attempt, when the login fails", async () => {
    const fetchMock = stubFetch(json(401, { code: "CREDENCIALES_INVALIDAS", message: "El correo o la contraseña son incorrectos." }));
    await expect(login("t@flt.example", "mala")).rejects.toMatchObject({
      code: "CREDENCIALES_INVALIDAS",
      message: "El correo o la contraseña son incorrectos.",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not try to refresh when the second step fails", async () => {
    const fetchMock = stubFetch(json(401, { code: "CODIGO_INVALIDO", message: "El código no es válido." }));
    await expect(verifySecondStep("123456")).rejects.toMatchObject({ code: "CODIGO_INVALIDO" });
    expect(callsTo(fetchMock, "/v1/auth/refresh")).toHaveLength(0);
  });

  it("logout returns nothing on 204", async () => {
    stubFetch(new Response(null, { status: 204 }));
    await expect(logout()).resolves.toBeUndefined();
  });
});

describe("errors that explain themselves", () => {
  it("a 429 carries the seconds to wait from the body", async () => {
    stubFetch(json(429, { code: "DEMASIADAS_SOLICITUDES", message: "Hiciste muchas solicitudes. Espera 42 segundos e intenta de nuevo.", data: { retryAfterSeconds: 42 } }));

    const error = await login("a@flt.example", "x").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "DEMASIADAS_SOLICITUDES", retryAfterSeconds: 42 });
    expect((error as ApiError).message).toContain("Espera 42 segundos");
  });

  it("without data in the body it falls back to the Retry-After header", async () => {
    stubFetch(new Response(JSON.stringify({ code: "DEMASIADAS_SOLICITUDES", message: "Espera." }), { status: 429, headers: { "Retry-After": "30" } }));

    const error = await login("a@flt.example", "x").catch((e: unknown) => e);

    expect(error).toMatchObject({ retryAfterSeconds: 30 });
  });

  it("other errors have no wait time and keep the extra data of the API", async () => {
    stubFetch(json(409, { code: "HORA_NO_DISPONIBLE", message: "Esa hora ya se ocupó. Elige otra.", data: { alternativeSlots: [{ start: "2026-03-10T14:00:00Z" }] } }));

    const error = await login("a@flt.example", "x").catch((e: unknown) => e);

    expect(error).toMatchObject({ code: "HORA_NO_DISPONIBLE", data: { alternativeSlots: [{ start: "2026-03-10T14:00:00Z" }] } });
    expect((error as ApiError).retryAfterSeconds).toBeUndefined();
  });

  it("an unexpected 500 shows the API's fixed code and Spanish message", async () => {
    stubFetch(json(500, { code: "ERROR_INTERNO", message: "Algo salió mal de nuestro lado. Intenta de nuevo en unos minutos." }));

    await expect(login("a@flt.example", "x")).rejects.toMatchObject({ code: "ERROR_INTERNO" });
  });

  it("a 429 while renewing the session does not log the person out by itself", async () => {
    const fetchMock = stubFetch(json(401, { code: "NO_AUTENTICADO", message: "Debes iniciar sesión para continuar." }), json(429, { code: "DEMASIADAS_SOLICITUDES", message: "Espera." }));

    await expect(getSession()).rejects.toMatchObject({ code: "NO_AUTENTICADO" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("renewing the session", () => {
  it("on a 401 it refreshes once and repeats the request", async () => {
    const fetchMock = stubFetch(
      json(401, { code: "NO_AUTENTICADO", message: "Debes iniciar sesión para continuar." }),
      json(200, session),
      json(200, session),
    );
    await expect(getSession()).resolves.toEqual(session);
    expect(fetchMock.mock.calls.map(([url]) => String(url).replace(/^.*\/v1/, "/v1"))).toEqual([
      "/v1/auth/session",
      "/v1/auth/refresh",
      "/v1/auth/session",
    ]);
  });

  it("if the refresh fails it gives back the original 401 and does not loop", async () => {
    const fetchMock = stubFetch(
      json(401, { code: "NO_AUTENTICADO", message: "Debes iniciar sesión para continuar." }),
      json(401, { code: "SESION_INVALIDA", message: "Tu sesión no es válida o expiró." }),
    );
    await expect(getSession()).rejects.toMatchObject({ code: "NO_AUTENTICADO" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("if the retry is also a 401 it stops there", async () => {
    const fetchMock = stubFetch(
      json(401, { code: "NO_AUTENTICADO", message: "x" }),
      json(200, session),
      json(401, { code: "NO_AUTENTICADO", message: "x" }),
    );
    await expect(getSession()).rejects.toMatchObject({ code: "NO_AUTENTICADO" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("two requests that fail at once share a single refresh", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).endsWith("/v1/auth/refresh")) return json(200, session);
      return fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/v1/auth/session")).length <= 2
        ? json(401, { code: "NO_AUTENTICADO", message: "x" })
        : json(200, session);
    });
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([getSession(), getSession()]);

    expect(callsTo(fetchMock, "/v1/auth/refresh")).toHaveLength(1);
  });

  it("refreshSession calls the refresh route and returns the session", async () => {
    const fetchMock = stubFetch(json(200, session));
    await expect(refreshSession()).resolves.toEqual(session);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/auth\/refresh$/);
  });
});

describe("getFailedEmails", () => {
  const failed = [{ id: "a1", template: "CreatePassword", recipient: "t@flt.example", reason: "La dirección no existe", attempts: 6, lastAttemptAt: "2026-03-10T20:32:00Z" }];

  it("asks /v1/panel/emails/failed with the session cookies and returns the list", async () => {
    const fetchMock = stubFetch(json(200, failed));

    await expect(getFailedEmails()).resolves.toEqual(failed);

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/panel\/emails\/failed$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "GET", credentials: "include" });
  });

  it("renews the session once on 401 and repeats", async () => {
    const fetchMock = stubFetch(json(401, { code: "NO_AUTENTICADO", message: "x" }), json(200, session), json(200, failed));

    await expect(getFailedEmails()).resolves.toEqual(failed);

    expect(callsTo(fetchMock, "/v1/auth/refresh")).toHaveLength(1);
    expect(callsTo(fetchMock, "/v1/panel/emails/failed")).toHaveLength(2);
  });

  it("throws the API error on 403", async () => {
    stubFetch(json(403, { code: "ACCESO_DENEGADO", message: "No tienes permiso para esta acción." }));

    await expect(getFailedEmails()).rejects.toMatchObject({ code: "ACCESO_DENEGADO" });
  });
});

describe("password link", () => {
  it("asks for the link with POST /v1/auth/password/link and accepts the empty 202", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 202 }));

    await expect(requestPasswordLink("t@flt.example")).resolves.toBeUndefined();

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/auth\/password\/link$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST", credentials: "include", body: JSON.stringify({ email: "t@flt.example" }) });
  });

  it("does not try to renew a session on 401 (there is none)", async () => {
    const fetchMock = stubFetch(json(401, { code: "NO_AUTENTICADO", message: "x" }));

    await expect(requestPasswordLink("t@flt.example")).rejects.toMatchObject({ code: "NO_AUTENTICADO" });

    expect(callsTo(fetchMock, "/v1/auth/refresh")).toHaveLength(0);
  });

  it("saves the password with PUT /v1/auth/password and the three fields", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    await expect(setPassword("tok", "Clave-Larga-91!", "Clave-Larga-91!")).resolves.toBeUndefined();

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/auth\/password$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "PUT",
      body: JSON.stringify({ token: "tok", newPassword: "Clave-Larga-91!", confirmPassword: "Clave-Larga-91!" }),
    });
  });

  it("throws the API's code and message when the link is no good", async () => {
    stubFetch(json(400, { code: "ENLACE_INVALIDO", message: "El enlace venció o ya se usó. Pide otro." }));

    await expect(setPassword("tok", "x", "x")).rejects.toMatchObject({ code: "ENLACE_INVALIDO", message: "El enlace venció o ya se usó. Pide otro." });
  });
});

describe("users", () => {
  const list = [{ id: "a1", name: "Rosa", email: "r@flt.example", role: "Administrator", isActive: true, isCurrent: true }];

  it("lists users with GET /v1/panel/users", async () => {
    const fetchMock = stubFetch(json(200, list));

    await expect(getUsers()).resolves.toEqual(list);

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/panel\/users$/);
  });

  it("changes the state with PUT /v1/panel/users/{id}/status and returns the updated user", async () => {
    const fetchMock = stubFetch(json(200, { ...list[0], isActive: false }));

    await expect(setUserStatus("a1", false)).resolves.toMatchObject({ isActive: false });

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/panel\/users\/a1\/status$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "PUT", body: JSON.stringify({ isActive: false }) });
  });

  it("throws the API error when the administrator is deactivated", async () => {
    stubFetch(json(409, { code: "ADMINISTRADOR_NO_DESACTIVABLE", message: "El administrador no se puede desactivar." }));

    await expect(setUserStatus("a1", false)).rejects.toMatchObject({ code: "ADMINISTRADOR_NO_DESACTIVABLE" });
  });
});

describe("026: proof and delivery", () => {
  it("uploads the proof as multipart in the field `file` to the tracking link, without a JSON content type", async () => {
    const fetchMock = stubFetch(json(200, { number: "0007" }));
    const file = new File([new Uint8Array(10)], "p.png", { type: "image/png" });

    await expect(uploadProof("abc", file)).resolves.toMatchObject({ number: "0007" });

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/tracking\/abc\/proof$/);
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect((init.body as FormData).get("file")).toBeInstanceOf(File);
  });

  it("throws the API error when the proof is invalid", async () => {
    stubFetch(json(400, { code: "ARCHIVO_INVALIDO", message: "El archivo no es válido." }));

    await expect(uploadProof("abc", new File([new Uint8Array(1)], "p.png"))).rejects.toMatchObject({ code: "ARCHIVO_INVALIDO" });
  });

  it("verifies a proof sending the reason only when rejecting", async () => {
    const fetchMock = stubFetch(json(200, {}), json(200, {}));

    await verifyProof("p1", true);
    await verifyProof("p1", false, "Borroso");

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/panel\/payment-proofs\/p1\/verify$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ body: JSON.stringify({ approve: true }) });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ body: JSON.stringify({ approve: false, reason: "Borroso" }) });
  });

  it("delivers with cashReceived only when it is a cash order", async () => {
    const fetchMock = stubFetch(json(200, {}), json(200, {}));

    await deliverOrder("o1", true);
    await deliverOrder("o1");

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/panel\/orders\/o1\/deliver$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ body: JSON.stringify({ cashReceived: true }) });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ body: JSON.stringify({}) });
  });
});
