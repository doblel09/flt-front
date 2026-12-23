import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AreaGate } from "./AreaGate";
import { SessionContext } from "@/lib/auth/SessionProvider";
import type { Role } from "@/lib/api/types";

function renderAs(role: Role, area: "intercom" | "electronics") {
  const user = { id: "1", name: "Ana", email: "a@flt.example", role, isActive: true };
  return render(
    <SessionContext.Provider value={{ status: "authenticated", user, signOut: async () => {}, retry: () => {} }}>
      <AreaGate area={area}>
        <p data-testid="contenido">Contenido del área</p>
      </AreaGate>
    </SessionContext.Provider>,
  );
}

describe("AreaGate", () => {
  it("shows the content to a role that has access", () => {
    renderAs("Technician", "intercom");
    expect(screen.getByTestId("contenido")).toBeInTheDocument();
    expect(screen.queryByTestId("panel-sin-permiso")).not.toBeInTheDocument();
  });

  it.each([
    ["Technician", "electronics"],
    ["Salesperson", "intercom"],
  ] as const)("shows «no tienes permiso» to %s in %s and hides the content", (role, area) => {
    renderAs(role, area);
    expect(screen.getByTestId("panel-sin-permiso")).toHaveTextContent("No tienes permiso");
    expect(screen.queryByTestId("contenido")).not.toBeInTheDocument();
  });

  it("lets the administrator into both areas", () => {
    renderAs("Administrator", "electronics");
    expect(screen.getByTestId("contenido")).toBeInTheDocument();
  });
});
