import { afterEach, describe, expect, it, vi } from "vitest";
import { getPanelDrafts, revokePanelDraft } from "./client";

function stubFetch(...responses: Response[]) {
  const fetchMock = vi.fn();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("028.5 BOR-12: panel drafts", () => {
  it("lists the drafts from /v1/panel/drafts", async () => {
    const fetchMock = stubFetch(new Response(JSON.stringify([{ id: "b1", status: "Open" }]), { status: 200 }));

    await expect(getPanelDrafts()).resolves.toEqual([{ id: "b1", status: "Open" }]);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/panel\/drafts$/);
  });

  it("revokes a draft with DELETE and accepts the empty 204", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    await expect(revokePanelDraft("b1")).resolves.toBeUndefined();
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/v1\/panel\/drafts\/b1$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
  });
});
