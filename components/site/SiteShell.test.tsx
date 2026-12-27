import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteShell } from "./SiteShell";
import { EMPTY, getPublicBusiness, pathname, renderWithBusiness } from "./siteTestSupport";

vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  getPublicBusiness: () => getPublicBusiness(),
}));

afterEach(() => getPublicBusiness.mockReset());

describe("SiteShell", () => {
  it("wraps the page with the header, the footer and the WhatsApp button", async () => {
    renderWithBusiness(<SiteShell><p>contenido</p></SiteShell>);

    expect(screen.getByText("contenido")).toBeInTheDocument();
    expect(screen.getByTestId("sitio-encabezado")).toBeInTheDocument();
    expect(await screen.findByTestId("sitio-pie-telefono")).toHaveTextContent("809-555-0100");
    expect(screen.getByTestId("sitio-pie-correo")).toHaveTextContent("ventas@flt.example");
    expect(screen.getByTestId("sitio-pie-ciudad")).toHaveTextContent("Santo Domingo Este");
    expect(screen.getByTestId("sitio-pie-terminos")).toHaveAttribute("href", "/terminos");
    expect(await screen.findByTestId("sitio-whatsapp")).toBeInTheDocument();
  });

  it("hides the footer rows the administrator has not filled in, and never invents the creator credit", async () => {
    renderWithBusiness(<SiteShell><p>contenido</p></SiteShell>, EMPTY);

    expect(await screen.findByTestId("sitio-pie-ciudad")).toBeInTheDocument();
    expect(screen.queryByTestId("sitio-pie-telefono")).not.toBeInTheDocument();
    expect(screen.queryByTestId("sitio-pie-correo")).not.toBeInTheDocument();
    expect(screen.queryByText(/Sitio creado por/)).not.toBeInTheDocument();
    expect(screen.queryByTestId("sitio-whatsapp")).not.toBeInTheDocument();
  });

  it("never shows a full address", async () => {
    renderWithBusiness(<SiteShell><p>contenido</p></SiteShell>);
    expect(await screen.findByTestId("sitio-pie")).not.toHaveTextContent(/calle|av\./i);
  });
});
