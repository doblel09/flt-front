import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionProvider } from "@/lib/auth/SessionProvider";
import { PanelShell } from "@/components/auth/PanelShell";
import { setViewport } from "@/test-utils/viewport";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/panel" }));

const getSession = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), getSession: () => getSession() }));

beforeEach(() => setViewport(1280));
afterEach(() => getSession.mockReset());

const sessionOf = (role: string) => ({
  user: { id: "1", name: "Ana Pérez", email: "a@flt.example", role, isActive: true },
  expiresAt: "2026-03-10T11:15:00Z",
});

function renderShell() {
  return render(
    <SessionProvider>
      <PanelShell>
        <p data-testid="contenido">Contenido</p>
      </PanelShell>
    </SessionProvider>,
  );
}

describe("PanelShell — «Puntos de recogida» (024)", () => {
  it("the administrator sees the entry, which opens the points screen", async () => {
    getSession.mockResolvedValue(sessionOf("Administrator"));
    renderShell();

    const link = await screen.findByTestId("panel-menu-puntos-recogida");
    expect(link).toHaveAttribute("href", "/panel/puntos-recogida");
    expect(link).toHaveTextContent("Puntos de recogida");
  });

  it.each(["Technician", "Salesperson"])("%s does not see it (the salesperson publishes hours from «Disponibilidad»)", async (role) => {
    getSession.mockResolvedValue(sessionOf(role));
    renderShell();

    await screen.findByTestId("contenido");
    expect(screen.queryByTestId("panel-menu-puntos-recogida")).not.toBeInTheDocument();
  });
});
