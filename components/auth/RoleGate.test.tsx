import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RoleGate } from "./RoleGate";
import { SessionContext } from "@/lib/auth/SessionProvider";
import type { Role } from "@/lib/api/types";

function renderAs(role: Role, allowed: Role) {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <RoleGate role={allowed}>
        <p data-testid="contenido">Solo para el rol</p>
      </RoleGate>
    </SessionContext.Provider>,
  );
}

describe("RoleGate", () => {
  it("shows the content to the role", () => {
    renderAs("Administrator", "Administrator");
    expect(screen.getByTestId("contenido")).toBeInTheDocument();
  });

  it.each(["Technician", "Salesperson"] as const)("shows «no tienes permiso» to %s and hides the content", (role) => {
    renderAs(role, "Administrator");
    expect(screen.getByTestId("panel-sin-permiso")).toHaveTextContent("No tienes permiso");
    expect(screen.queryByTestId("contenido")).not.toBeInTheDocument();
  });

  it("shows nothing while the session is not confirmed", () => {
    render(
      <SessionContext.Provider value={{ status: "loading", user: undefined, signOut: async () => {}, retry: () => {} }}>
        <RoleGate role="Administrator">
          <p data-testid="contenido">Solo para el rol</p>
        </RoleGate>
      </SessionContext.Provider>,
    );
    expect(screen.queryByTestId("contenido")).not.toBeInTheDocument();
    expect(screen.queryByTestId("panel-sin-permiso")).not.toBeInTheDocument();
  });
});
