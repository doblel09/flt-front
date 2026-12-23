import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { SessionProvider } from "@/lib/auth/SessionProvider";
import { PanelShell } from "./PanelShell";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const getSession = vi.fn();
const logout = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  getSession: () => getSession(),
  logout: () => logout(),
}));

beforeEach(() => logout.mockResolvedValue(undefined));
afterEach(() => {
  getSession.mockReset();
  logout.mockReset();
  replace.mockReset();
});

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

describe("PanelShell menu", () => {
  // 007: el técnico entra a sus tarifas y marcas; el vendedor no tiene nada en Ajustes.
  it.each(["Administrator", "Technician"])("gives %s a «Ajustes» entry", async (role) => {
    getSession.mockResolvedValue(sessionOf(role));
    renderShell();

    expect(await screen.findByTestId("panel-menu-ajustes")).toHaveAttribute("href", "/panel/ajustes");
  });

  // 008: cada área publica sus horas.
  it.each(["Administrator", "Technician", "Salesperson"])("gives %s a «Disponibilidad» entry", async (role) => {
    getSession.mockResolvedValue(sessionOf(role));
    renderShell();

    expect(await screen.findByTestId("panel-menu-disponibilidad")).toHaveAttribute("href", "/panel/disponibilidad");
  });

  // 025: el vendedor ve las órdenes de tienda.
  it.each([["Administrator", true], ["Technician", true], ["Salesperson", true]])("gives %s the «Órdenes» entry: %s", async (role, expected) => {
    getSession.mockResolvedValue(sessionOf(role as string));
    renderShell();

    await screen.findByTestId("panel-usuario");
    if (expected) expect(screen.getByTestId("panel-menu-ordenes")).toHaveAttribute("href", "/panel/ordenes");
    else expect(screen.queryByTestId("panel-menu-ordenes")).not.toBeInTheDocument();
  });

  // 020: el vendedor factura electrónicos.
  it.each([["Administrator", true], ["Technician", true], ["Salesperson", true]])("gives %s the «Facturas» entry: %s", async (role, expected) => {
    getSession.mockResolvedValue(sessionOf(role as string));
    renderShell();

    await screen.findByTestId("panel-usuario");
    if (expected) expect(screen.getByTestId("panel-menu-facturas")).toHaveAttribute("href", "/panel/facturas");
    else expect(screen.queryByTestId("panel-menu-facturas")).not.toBeInTheDocument();
  });

  // 019 y 023: el catálogo lo ven el técnico (intercomunicación), el vendedor (electrónicos) y el administrador (ambos).
  it.each([["Administrator", true], ["Technician", true], ["Salesperson", true]])("gives %s the «Catálogo» entry: %s", async (role, expected) => {
    getSession.mockResolvedValue(sessionOf(role as string));
    renderShell();

    await screen.findByTestId("panel-usuario");
    if (expected) expect(screen.getByTestId("panel-menu-catalogo")).toHaveAttribute("href", "/panel/catalogo");
    else expect(screen.queryByTestId("panel-menu-catalogo")).not.toBeInTheDocument();
  });

  it.each(["Administrator", "Technician", "Salesperson"])("gives %s an «Agenda» entry", async (role) => {
    getSession.mockResolvedValue(sessionOf(role));
    renderShell();

    expect(await screen.findByTestId("panel-menu-agenda")).toHaveAttribute("href", "/panel/agenda");
  });

  it("does not show «Ajustes» to the salesperson", async () => {
    getSession.mockResolvedValue(sessionOf("Salesperson"));
    renderShell();

    await screen.findByTestId("contenido");
    expect(screen.queryByTestId("panel-menu-ajustes")).not.toBeInTheDocument();
  });
});

describe("PanelShell", () => {
  it("shows loading while it checks the session and hides the content", () => {
    getSession.mockReturnValue(new Promise(() => {}));
    renderShell();
    expect(screen.getByTestId("panel-cargando")).toBeInTheDocument();
    expect(screen.queryByTestId("contenido")).not.toBeInTheDocument();
  });

  it("sends the visitor to the login when there is no session, without showing the content", async () => {
    getSession.mockRejectedValue(new ApiError("NO_AUTENTICADO", "Debes iniciar sesión para continuar."));
    renderShell();
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/acceso"));
    expect(screen.queryByTestId("contenido")).not.toBeInTheDocument();
  });

  it("explains a connection problem instead of throwing the person out, and allows retrying", async () => {
    getSession.mockRejectedValueOnce(new ApiError("SIN_CONEXION", "No hay conexión con el servicio."));
    renderShell();

    expect(await screen.findByTestId("panel-error")).toHaveTextContent("No hay conexión con el servicio.");
    expect(replace).not.toHaveBeenCalled();

    getSession.mockResolvedValueOnce(sessionOf("Technician"));
    await userEvent.click(screen.getByTestId("panel-reintentar"));
    expect(await screen.findByTestId("contenido")).toBeInTheDocument();
  });

  it("the technician sees only the intercom area in the menu", async () => {
    getSession.mockResolvedValue(sessionOf("Technician"));
    renderShell();

    expect(await screen.findByTestId("panel-menu-intercomunicacion")).toHaveAttribute("href", "/panel/intercomunicacion");
    expect(screen.queryByTestId("panel-menu-electronicos")).not.toBeInTheDocument();
  });

  it("the salesperson sees only the electronics area in the menu", async () => {
    getSession.mockResolvedValue(sessionOf("Salesperson"));
    renderShell();

    expect(await screen.findByTestId("panel-menu-electronicos")).toHaveAttribute("href", "/panel/electronicos");
    expect(screen.queryByTestId("panel-menu-intercomunicacion")).not.toBeInTheDocument();
  });

  it("the administrator sees both areas", async () => {
    getSession.mockResolvedValue(sessionOf("Administrator"));
    renderShell();

    expect(await screen.findByTestId("panel-menu-intercomunicacion")).toBeInTheDocument();
    expect(screen.getByTestId("panel-menu-electronicos")).toBeInTheDocument();
  });

  it("shows who is signed in and their role in Spanish", async () => {
    getSession.mockResolvedValue(sessionOf("Technician"));
    renderShell();

    expect(await screen.findByTestId("panel-usuario")).toHaveTextContent("Ana Pérez");
    expect(screen.getByTestId("panel-rol")).toHaveTextContent("Técnico");
    expect(screen.getByTestId("contenido")).toBeInTheDocument();
  });

  it("signing out closes the session on the API and goes to the login", async () => {
    getSession.mockResolvedValue(sessionOf("Technician"));
    renderShell();

    await userEvent.click(await screen.findByTestId("panel-salir"));

    expect(logout).toHaveBeenCalled();
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/acceso"));
  });

  it("still goes to the login if closing the session fails (the cookies are cleared by the API or expire)", async () => {
    getSession.mockResolvedValue(sessionOf("Technician"));
    logout.mockRejectedValue(new ApiError("SIN_CONEXION", "No hay conexión."));
    renderShell();

    await userEvent.click(await screen.findByTestId("panel-salir"));

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/acceso"));
  });
});
