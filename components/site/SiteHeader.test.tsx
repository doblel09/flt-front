import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "./SiteHeader";
import { getPublicBusiness, pathname, renderWithBusiness } from "./siteTestSupport";

vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  getPublicBusiness: () => getPublicBusiness(),
}));

afterEach(() => getPublicBusiness.mockReset());

describe("SiteHeader", () => {
  it("counts the units in the cart", () => {
    window.localStorage.setItem("flt-cart", JSON.stringify([{ id: "a", quantity: 2 }, { id: "b", quantity: 1 }]));
    renderWithBusiness(<SiteHeader />);
    expect(screen.getByTestId("sitio-carrito-contador")).toHaveTextContent("3");
    window.localStorage.clear();
  });

  it("021: the cart icon links to the cart page", () => {
    renderWithBusiness(<SiteHeader />);
    expect(screen.getByTestId("sitio-carrito")).toHaveAttribute("href", "/carrito");
  });

  it("shows the logo, the links of the pages that exist and the cart with no items", () => {
    renderWithBusiness(<SiteHeader />);

    expect(screen.getByTestId("sitio-logo")).toHaveAttribute("href", "/");
    expect(screen.getByTestId("sitio-nav-inicio")).toHaveAttribute("href", "/");
    expect(screen.getByTestId("sitio-nav-equipos")).toHaveAttribute("href", "/equipos");
    expect(screen.getByTestId("sitio-nav-reparar")).toHaveAttribute("href", "/reparar");
    expect(screen.getByTestId("sitio-nav-nosotros")).toHaveAttribute("href", "/nosotros");
    expect(screen.getByTestId("sitio-nav-contacto")).toHaveAttribute("href", "/contacto");
    expect(screen.getByTestId("sitio-carrito-contador")).toHaveTextContent("0");
  });

  it("023: links the electronics shop, which now exists", () => {
    renderWithBusiness(<SiteHeader />);
    expect(screen.getByTestId("sitio-nav-electronicos")).toHaveAttribute("href", "/electronicos");
  });

  it("opens the menu with the hamburger button, and closes it when a link is chosen", async () => {
    renderWithBusiness(<SiteHeader />);
    const button = screen.getByTestId("sitio-menu-boton");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("sitio-menu")).not.toBeInTheDocument();

    await userEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("sitio-menu")).toBeInTheDocument();
    expect(screen.getByTestId("sitio-menu-nosotros")).toHaveAttribute("href", "/nosotros");
    expect(screen.getByTestId("sitio-menu-contacto")).toHaveAttribute("href", "/contacto");
    expect(screen.getByTestId("sitio-menu-reparar")).toHaveAttribute("href", "/reparar");
    expect(screen.getByTestId("sitio-menu-equipos")).toHaveAttribute("href", "/equipos");

    await userEvent.click(screen.getByTestId("sitio-menu-nosotros"));
    expect(screen.queryByTestId("sitio-menu")).not.toBeInTheDocument();
  });

  it("closes the menu with Escape and gives the focus back to the button", async () => {
    renderWithBusiness(<SiteHeader />);
    const button = screen.getByTestId("sitio-menu-boton");
    await userEvent.click(button);
    expect(screen.getByTestId("sitio-menu")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByTestId("sitio-menu")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("closes the menu with the same button", async () => {
    renderWithBusiness(<SiteHeader />);
    await userEvent.click(screen.getByTestId("sitio-menu-boton"));
    await userEvent.click(screen.getByTestId("sitio-menu-boton"));
    expect(screen.queryByTestId("sitio-menu")).not.toBeInTheDocument();
  });
});
