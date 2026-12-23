import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import AboutPage from "@/app/(sitio)/nosotros/page";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { getPublicBusiness, pathname, renderWithBusiness } from "@/components/site/siteTestSupport";

vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  getPublicBusiness: () => getPublicBusiness(),
}));

afterEach(() => getPublicBusiness.mockReset());

describe("Enlaces a la tienda de electrónicos (023)", () => {
  it("the header has «Electrónicos» in the menu bar and in the hamburger menu", async () => {
    renderWithBusiness(<SiteHeader />);
    expect(screen.getByTestId("sitio-nav-electronicos")).toHaveAttribute("href", "/electronicos");
    expect(screen.getByTestId("sitio-nav-electronicos")).toHaveTextContent("Electrónicos");

    await userEvent.click(screen.getByTestId("sitio-menu-boton"));
    expect(screen.getByTestId("sitio-menu-electronicos")).toHaveAttribute("href", "/electronicos");
  });

  it("the footer links to the shop", () => {
    renderWithBusiness(<SiteFooter />);
    expect(screen.getByTestId("sitio-pie-electronicos")).toHaveAttribute("href", "/electronicos");
  });

  it("Nosotros links the electronics it sells to the shop", () => {
    renderWithBusiness(<AboutPage />);
    expect(screen.getByTestId("nosotros-electronicos")).toHaveAttribute("href", "/electronicos");
  });
});
