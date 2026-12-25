import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiKey, getApiKeys, revokeApiKey } from "./client";

function stubFetch(...responses: Response[]) {
  const fetchMock = vi.fn();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("027: chatbot key", () => {
  it("lists the keys from /v1/panel/api-keys", async () => {
    const fetchMock = stubFetch(new Response(JSON.stringify([{ id: "k1", name: "n8n" }]), { status: 200 }));

    await expect(getApiKeys()).resolves.toEqual([{ id: "k1", name: "n8n" }]);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/panel\/api-keys$/);
  });

  it("creates a key sending only its name and returns the secret", async () => {
    const fetchMock = stubFetch(new Response(JSON.stringify({ id: "k1", secret: "flt_bot_x" }), { status: 201 }));

    await expect(createApiKey("n8n")).resolves.toMatchObject({ secret: "flt_bot_x" });
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST", body: JSON.stringify({ name: "n8n" }) });
  });

  it("revokes a key with DELETE and accepts the empty 204", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    await expect(revokeApiKey("k1")).resolves.toBeUndefined();
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/panel\/api-keys\/k1$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
  });

  it("throws the API error with its code", async () => {
    stubFetch(new Response(JSON.stringify({ code: "CLAVES_ACTIVAS_MAXIMAS", message: "Ya hay 2." }), { status: 409 }));

    await expect(createApiKey("n8n")).rejects.toMatchObject({ code: "CLAVES_ACTIVAS_MAXIMAS" });
  });
});
