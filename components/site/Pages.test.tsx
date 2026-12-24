import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContactPage from "@/app/(sitio)/contacto/page";
import HomePage from "@/app/(sitio)/page";
import AboutPage from "@/app/(sitio)/nosotros/page";
import TermsPage from "@/app/(sitio)/terminos/page";
import { EMPTY, getPublicBusiness, pathname, renderWithBusiness } from "./siteTestSupport";

vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  getPublicBusiness: () => getPublicBusiness(),
  getProducts: () => getProducts(),
}));
const getProducts = vi.hoisted(() => vi.fn());
const product = (id: string, available: boolean) => ({ id, name: "Equipo " + id, model: null, category: "VideoIntercom", categoryName: "Videoporteros", brandId: null, brandName: null, price: 1000, installationIncluded: true, available, propertyTypes: [], imageUrl: null });

afterEach(() => {
  getPublicBusiness.mockReset();
  getProducts.mockReset();
});

describe("Inicio", () => {
  it("offers the repair request and the equipment, and hides the featured section when there is none", async () => {
    getProducts.mockResolvedValue([]);
    renderWithBusiness(<HomePage />);

    expect(screen.getByTestId("inicio-titulo")).toHaveTextContent("¿Sabes quién llega antes de abrir?");
    expect(screen.getByTestId("inicio-reparar")).toHaveAttribute("href", "/reparar");
    expect(screen.getByTestId("inicio-evaluacion")).toHaveAttribute("href", "/reparar");
    expect(screen.getByTestId("inicio-comprar")).toHaveAttribute("href", "/equipos");
    await vi.waitFor(() => expect(getProducts).toHaveBeenCalled());
    expect(screen.queryByTestId("inicio-destacados")).not.toBeInTheDocument();
    expect(screen.queryByText("Ver la tienda")).not.toBeInTheDocument();
  });

  it("shows the first 3 available products as featured", async () => {
    getProducts.mockResolvedValue([product("a", false), product("b", true), product("c", true), product("d", true), product("e", true)]);
    renderWithBusiness(<HomePage />);

    expect(await screen.findByTestId("inicio-destacados")).toBeInTheDocument();
    expect(screen.getAllByTestId(/^inicio-destacado-tarjeta-/)).toHaveLength(3);
    expect(screen.queryByTestId("inicio-destacado-tarjeta-a")).not.toBeInTheDocument();
    expect(screen.queryByTestId("inicio-destacado-tarjeta-e")).not.toBeInTheDocument();
    expect(screen.getByTestId("inicio-destacado-enlace-b")).toHaveAttribute("href", "/equipos/b");
  });

  it("does not show prices in the featured equipment", async () => {
    getProducts.mockResolvedValue([product("b", true), product("c", true)]);
    renderWithBusiness(<HomePage />);

    expect(await screen.findByTestId("inicio-destacado-tarjeta-b")).toBeInTheDocument();
    expect(screen.queryByTestId(/^inicio-destacado-precio-/)).not.toBeInTheDocument();
  });

  it("hides the featured section when the catalog fails to load", async () => {
    getProducts.mockRejectedValue(new Error("x"));
    renderWithBusiness(<HomePage />);
    await vi.waitFor(() => expect(getProducts).toHaveBeenCalled());
    expect(screen.queryByTestId("inicio-destacados")).not.toBeInTheDocument();
  });
});

describe("Nosotros", () => {
  it("explains what the business does and links to Contacto and the repair request", () => {
    renderWithBusiness(<AboutPage />);

    expect(screen.getByTestId("nosotros-titulo")).toBeInTheDocument();
    expect(screen.getByTestId("nosotros-reparar")).toHaveAttribute("href", "/reparar");
    expect(screen.getByTestId("nosotros-contacto")).toHaveAttribute("href", "/contacto");
    expect(screen.getByTestId("nosotros-zona")).toHaveTextContent("Santo Domingo Este");
  });
});

describe("Contacto", () => {
  it("shows loading while the business data arrives", () => {
    getPublicBusiness.mockReturnValue(new Promise(() => {}));
    renderWithBusiness(<ContactPage />);
    expect(screen.getByTestId("contacto-cargando")).toBeInTheDocument();
  });

  it("shows the WhatsApp and the email the administrator wrote", async () => {
    renderWithBusiness(<ContactPage />);

    expect(await screen.findByTestId("contacto-whatsapp-numero")).toHaveTextContent("+1 809 555 0101");
    expect(screen.getByTestId("contacto-whatsapp-enlace").getAttribute("href")!.startsWith("https://wa.me/18095550101")).toBe(true);
    expect(screen.getByTestId("contacto-correo-direccion")).toHaveTextContent("ventas@flt.example");
    expect(screen.getByTestId("contacto-correo-enlace")).toHaveAttribute("href", "mailto:ventas@flt.example");
    expect(screen.getByTestId("contacto-datos")).toBeInTheDocument();
  });

  it("hides the rows without data instead of showing a gap, and says so in the rights section", async () => {
    renderWithBusiness(<ContactPage />, EMPTY);

    expect(await screen.findByTestId("contacto-sin-medios")).toBeInTheDocument();
    expect(screen.queryByTestId("contacto-whatsapp")).not.toBeInTheDocument();
    expect(screen.queryByTestId("contacto-correo")).not.toBeInTheDocument();
  });

  it("shows only the email when there is no WhatsApp", async () => {
    renderWithBusiness(<ContactPage />, { ...EMPTY, email: "ventas@flt.example" });

    expect(await screen.findByTestId("contacto-correo")).toBeInTheDocument();
    expect(screen.queryByTestId("contacto-whatsapp")).not.toBeInTheDocument();
    expect(screen.queryByTestId("contacto-sin-medios")).not.toBeInTheDocument();
  });

  it("shows the error and allows retrying", async () => {
    renderWithBusiness(<ContactPage />, new Error("sin conexión"));
    expect(await screen.findByTestId("contacto-error")).toBeInTheDocument();

    getPublicBusiness.mockResolvedValue({ ...EMPTY, email: "ventas@flt.example" });
    await userEvent.click(screen.getByTestId("contacto-reintentar"));
    expect(await screen.findByTestId("contacto-correo")).toBeInTheDocument();
  });
});

describe("Términos", () => {
  it("keeps the terms and points to Contacto to see, correct or delete the data", () => {
    renderWithBusiness(<TermsPage />);

    expect(screen.getByTestId("terminos")).toHaveTextContent("Versión 1");
    expect(screen.getByTestId("terminos-contacto")).toHaveAttribute("href", "/contacto#datos");
  });
});
