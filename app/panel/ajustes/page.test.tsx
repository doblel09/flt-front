import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SettingsPage from "./page";
import { SessionContext } from "@/lib/auth/SessionProvider";
import type { Role } from "@/lib/api/types";

const { getUsers } = vi.hoisted(() => ({ getUsers: vi.fn() }));
vi.mock("@/lib/api/client", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api/client")>()), getUsers }));

function renderAs(role: Role) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <SettingsPage />
    </SessionContext.Provider>,
  );
}

beforeEach(() => getUsers.mockReset().mockResolvedValue([]));

describe("/panel/ajustes", () => {
  it("shows Ajustes with the Usuarios section to the administrator", async () => {
    getUsers.mockResolvedValue([{ id: "a1", name: "Rosa", email: "r@flt.example", role: "Administrator", isActive: true, isCurrent: true }]);
    renderAs("Administrator");

    expect(screen.getByTestId("ajustes-titulo")).toHaveTextContent("Ajustes");
    expect(await screen.findByTestId("usuarios-tabla")).toBeInTheDocument();
  });

  it.each(["Technician", "Salesperson"] as const)("tells %s they have no permission and never asks the API", (role) => {
    renderAs(role);

    expect(screen.getByTestId("panel-sin-permiso")).toBeInTheDocument();
    expect(screen.queryByTestId("ajustes-titulo")).not.toBeInTheDocument();
    expect(getUsers).not.toHaveBeenCalled();
  });
});
