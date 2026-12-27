import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { SessionProvider } from "@/lib/auth/SessionProvider";
import { setViewport } from "@/test-utils/viewport";
import { PanelShell } from "./PanelShell";

const replace = vi.fn();
let pathname = "/panel";
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => pathname }));

const getSession = vi.fn();
const logout = vi.fn();
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  getSession: () => getSession(),
  logout: () => logout(),
}));

// Computadora por defecto (barra lateral con todas las entradas a la vista); el celular se prueba aparte.
beforeEach(() => {
  logout.mockResolvedValue(undefined);
  setViewport(1280);
  pathname = "/panel";
});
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

const labelsIn = (container: HTMLElement) => Array.from(container.querySelectorAll("nav a")).map((a) => a.textContent);

describe("PanelShell responsive (026.5, RSP-01 y RSP-07)", () => {
  it("on a wide screen shows the fixed sidebar with the user, the role and «Salir», and no menu button", async () => {
    getSession.mockResolvedValue(sessionOf("Administrator"));
    renderShell();

    const sidebar = await screen.findByTestId("panel-barra-lateral");
    expect(sidebar).toContainElement(screen.getByTestId("panel-usuario"));
    expect(sidebar).toContainElement(screen.getByTestId("panel-rol"));
    expect(sidebar).toContainElement(screen.getByTestId("panel-salir"));
    expect(screen.getByRole("navigation", { name: "Áreas del panel" })).toBeInTheDocument();
    expect(screen.queryByTestId("panel-menu-abrir")).not.toBeInTheDocument();
  });

  it("lists, in the design order, only what the administrator can open (no «Tráfico web», no «Hoy»)", async () => {
    getSession.mockResolvedValue(sessionOf("Administrator"));
    renderShell();

    await screen.findByTestId("panel-barra-lateral");
    expect(labelsIn(screen.getByTestId("panel-barra-lateral"))).toEqual([
      "Intercomunicación", "Electrónicos", "Órdenes", "Agenda", "Disponibilidad", "Facturas", "Catálogo", "Puntos de recogida", "Ajustes",
    ]);
  });

  it("gives the technician no pickup points and the salesperson no settings or intercom area", async () => {
    getSession.mockResolvedValue(sessionOf("Technician"));
    const technician = renderShell();
    await screen.findByTestId("panel-barra-lateral");
    expect(labelsIn(screen.getByTestId("panel-barra-lateral"))).toEqual([
      "Intercomunicación", "Órdenes", "Agenda", "Disponibilidad", "Facturas", "Catálogo", "Ajustes",
    ]);
    technician.unmount();

    getSession.mockResolvedValue(sessionOf("Salesperson"));
    renderShell();
    await screen.findByTestId("panel-barra-lateral");
    expect(labelsIn(screen.getByTestId("panel-barra-lateral"))).toEqual(["Electrónicos", "Órdenes", "Agenda", "Disponibilidad", "Facturas", "Catálogo"]);
  });

  it("marks the current area with aria-current, also inside its detail pages", async () => {
    pathname = "/panel/ordenes/o1";
    getSession.mockResolvedValue(sessionOf("Administrator"));
    renderShell();

    expect(await screen.findByTestId("panel-menu-ordenes")).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("panel-menu-agenda")).not.toHaveAttribute("aria-current");
    expect(screen.getByTestId("panel-menu-facturas")).not.toHaveAttribute("aria-current");
  });

  it("on a phone shows a top bar with a menu button and keeps the menu closed", async () => {
    setViewport(360);
    getSession.mockResolvedValue(sessionOf("Administrator"));
    renderShell();

    const open = await screen.findByTestId("panel-menu-abrir");
    expect(open).toHaveAccessibleName("Abrir menú");
    expect(open).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("panel-barra-lateral")).not.toBeInTheDocument();
    expect(screen.queryByTestId("panel-menu")).not.toBeInTheDocument();
    expect(screen.queryByTestId("panel-menu-ordenes")).not.toBeInTheDocument();
    expect(screen.getByTestId("contenido")).toBeInTheDocument();
  });

  it("opens the menu as a dialog with the same areas, the user, the role and «Salir», and moves the focus into it", async () => {
    setViewport(360);
    pathname = "/panel/agenda";
    getSession.mockResolvedValue(sessionOf("Technician"));
    renderShell();

    await userEvent.click(await screen.findByTestId("panel-menu-abrir"));

    const menu = screen.getByRole("dialog", { name: "Menú del panel" });
    expect(menu).toHaveAttribute("aria-modal", "true");
    expect(labelsIn(menu)).toEqual(["Intercomunicación", "Órdenes", "Agenda", "Disponibilidad", "Facturas", "Catálogo", "Ajustes"]);
    expect(screen.getByTestId("panel-menu-agenda")).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("panel-usuario")).toHaveTextContent("Ana Pérez");
    expect(screen.getByTestId("panel-rol")).toHaveTextContent("Técnico");
    expect(screen.getByTestId("panel-salir")).toBeInTheDocument();
    expect(screen.getByTestId("panel-menu-cerrar")).toHaveAccessibleName("Cerrar menú");
    expect(menu).toContainElement(document.activeElement as HTMLElement);
  });

  it("closes with Escape and gives the focus back to the menu button", async () => {
    setViewport(360);
    getSession.mockResolvedValue(sessionOf("Technician"));
    renderShell();
    const open = await screen.findByTestId("panel-menu-abrir");

    await userEvent.click(open);
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByTestId("panel-menu")).not.toBeInTheDocument();
    expect(open).toHaveFocus();
    expect(open).toHaveAttribute("aria-expanded", "false");
  });

  it("closes with its close button and when an area is chosen", async () => {
    setViewport(360);
    getSession.mockResolvedValue(sessionOf("Technician"));
    renderShell();

    await userEvent.click(await screen.findByTestId("panel-menu-abrir"));
    await userEvent.click(screen.getByTestId("panel-menu-cerrar"));
    expect(screen.queryByTestId("panel-menu")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("panel-menu-abrir"));
    await userEvent.click(screen.getByTestId("panel-menu-ordenes"));
    expect(screen.queryByTestId("panel-menu")).not.toBeInTheDocument();
  });

  it("keeps the focus inside the open menu when tabbing past the last control", async () => {
    setViewport(360);
    getSession.mockResolvedValue(sessionOf("Technician"));
    renderShell();

    await userEvent.click(await screen.findByTestId("panel-menu-abrir"));
    screen.getByTestId("panel-salir").focus();
    await userEvent.tab();

    expect(screen.getByTestId("panel-menu")).toContainElement(document.activeElement as HTMLElement);
  });

  it("signs out from the open menu", async () => {
    setViewport(360);
    getSession.mockResolvedValue(sessionOf("Technician"));
    renderShell();

    await userEvent.click(await screen.findByTestId("panel-menu-abrir"));
    await userEvent.click(screen.getByTestId("panel-salir"));

    expect(logout).toHaveBeenCalled();
  });

  it("closes the open menu when the screen becomes wide, and does not reopen it when it narrows again", async () => {
    setViewport(360);
    getSession.mockResolvedValue(sessionOf("Technician"));
    renderShell();
    await userEvent.click(await screen.findByTestId("panel-menu-abrir"));
    expect(screen.getByRole("dialog", { name: "Menú del panel" })).toBeInTheDocument();

    await act(async () => setViewport(1280));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("panel-barra-lateral")).toBeInTheDocument();

    await act(async () => setViewport(360));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("panel-menu-abrir")).toHaveAttribute("aria-expanded", "false");
  });

  it("limits the page content to 1200 px", async () => {
    getSession.mockResolvedValue(sessionOf("Administrator"));
    renderShell();

    expect(await screen.findByTestId("panel-contenido")).toHaveClass("max-w-[1200px]");
  });
});
