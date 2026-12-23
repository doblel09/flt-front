import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FailedEmailsPage from "./page";
import { SessionContext } from "@/lib/auth/SessionProvider";
import type { Role } from "@/lib/api/types";

const { getFailedEmails } = vi.hoisted(() => ({ getFailedEmails: vi.fn() }));
vi.mock("@/lib/api/client", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api/client")>()), getFailedEmails }));

function renderAs(role: Role) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <FailedEmailsPage />
    </SessionContext.Provider>,
  );
}

beforeEach(() => getFailedEmails.mockReset().mockResolvedValue([]));

describe("/panel/correos-no-enviados", () => {
  it("shows the page to the administrator", async () => {
    renderAs("Administrator");

    expect(await screen.findByTestId("correos-vacio")).toBeInTheDocument();
    expect(getFailedEmails).toHaveBeenCalledOnce();
  });

  it.each(["Technician", "Salesperson"] as const)("tells %s they have no permission and never asks the API", (role) => {
    renderAs(role);

    expect(screen.getByTestId("panel-sin-permiso")).toBeInTheDocument();
    expect(screen.queryByTestId("correos-titulo")).not.toBeInTheDocument();
    expect(getFailedEmails).not.toHaveBeenCalled();
  });
});
