import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ProductSummaryDto } from "@/lib/api/types";
import { ElectronicsShopView } from "./ElectronicsShopView";

const api = vi.hoisted(() => ({ getProducts: vi.fn(), getPublicBrands: vi.fn() }));
// getPublicBrands queda en el mock solo para comprobar que la tienda ya no lo pide (TIE-10).
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const product = (id: string, change: Partial<ProductSummaryDto> = {}): ProductSummaryDto => ({
  id, name: `Producto ${id}`, model: "X1", category: "Laptop", categoryName: "Laptops", brandId: null, brandName: "Lenovo", price: 32000,
  installationIncluded: false, available: true, propertyTypes: [], imageUrl: null, usage: "New", description: "Procesador, memoria y disco", ...change,
});

beforeEach(() => {
  api.getProducts.mockReset();
  api.getPublicBrands.mockReset();
  api.getPublicBrands.mockResolvedValue([{ id: "b1", name: "Kocom" }]);
});

describe("ElectronicsShopView", () => {
  it("TIE-06: each card says if the product is new or used, with its price and a link to its page", async () => {
    api.getProducts.mockResolvedValue([product("a"), product("b", { usage: "Used", price: 1200.5 })]);
    render(<ElectronicsShopView />);
    expect(screen.getByTestId("electronicos-cargando")).toBeInTheDocument();

    expect(await screen.findByTestId("electronicos-tarjeta-a")).toHaveTextContent("Producto a");
    expect(screen.getByTestId("electronicos-estado-a")).toHaveTextContent("Nuevo");
    expect(screen.getByTestId("electronicos-estado-b")).toHaveTextContent("Usado");
    expect(screen.getByTestId("electronicos-precio-b")).toHaveTextContent("RD$1,200.5");
    expect(screen.getByTestId("electronicos-tarjeta-a")).toHaveTextContent("Procesador, memoria y disco");
    expect(screen.getByTestId("electronicos-enlace-a")).toHaveAttribute("href", "/electronicos/a");
    expect(screen.getByTestId("electronicos-enlace-a")).toHaveTextContent("Ver producto");
    expect(screen.queryByTestId("electronicos-instalacion-a")).not.toBeInTheDocument();
  });

  it("TIE-10: there is no brand filter and the brand written for the product shows on its card", async () => {
    api.getProducts.mockResolvedValue([product("a"), product("b", { brandName: null })]);
    render(<ElectronicsShopView />);
    await screen.findByTestId("electronicos-tarjeta-a");

    expect(screen.getByTestId("electronicos-marca-a")).toHaveTextContent("Lenovo");
    expect(screen.queryByTestId("electronicos-marca-b")).not.toBeInTheDocument();
    expect(screen.queryByText("Marca")).not.toBeInTheDocument();
    expect(screen.queryByTestId("electronicos-marca-todas")).not.toBeInTheDocument();
    expect(api.getPublicBrands).not.toHaveBeenCalled();
  });

  it("TIE-10: a brand written with HTML is shown as plain text, never as markup", async () => {
    const evil = '<img src=x onerror="alert(1)"><b>negrita</b>';
    api.getProducts.mockResolvedValue([product("a", { brandName: evil })]);
    const { container } = render(<ElectronicsShopView />);
    await screen.findByTestId("electronicos-tarjeta-a");

    expect(screen.getByTestId("electronicos-marca-a")).toHaveTextContent(evil);
    expect(container.querySelector("img[onerror], b")).toBeNull();
  });

  it("asks only for electronics and sends the chosen state, categories and price range", async () => {
    api.getProducts.mockResolvedValue([product("a")]);
    render(<ElectronicsShopView />);
    await screen.findByTestId("electronicos-tarjeta-a");
    expect(api.getProducts).toHaveBeenLastCalledWith({ area: "Electronics" });

    await userEvent.click(screen.getByTestId("electronicos-estado-Used"));
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith({ area: "Electronics", usage: "Used" }));
    await userEvent.click(screen.getByTestId("electronicos-categoria-Mobile"));
    await userEvent.click(screen.getByTestId("electronicos-categoria-Console"));
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith({ area: "Electronics", usage: "Used", category: "Mobile,Console" }));
    await userEvent.type(screen.getByTestId("electronicos-precio-min"), "1000");
    await userEvent.type(screen.getByTestId("electronicos-precio-max"), "9000");
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith({ area: "Electronics", usage: "Used", category: "Mobile,Console", minPrice: 1000, maxPrice: 9000 }));

    await userEvent.click(screen.getByTestId("electronicos-estado-Used"));
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith(expect.not.objectContaining({ usage: expect.anything() })));
  });

  it("has the title, the search box and the category and state filters of the design", async () => {
    api.getProducts.mockResolvedValue([]);
    render(<ElectronicsShopView />);

    expect(screen.getByTestId("electronicos-titulo")).toHaveTextContent("Tienda de electrónicos");
    expect(screen.getByTestId("electronicos-buscar")).toHaveAttribute("placeholder", "Nombre o modelo");
    for (const label of ["Móviles", "Laptops", "Consolas", "Accesorios", "Nuevo", "Usado"]) expect(screen.getByLabelText(label)).toBeInTheDocument();
    await screen.findByTestId("electronicos-vacio");
  });

  it("shows the empty state when nothing matches", async () => {
    api.getProducts.mockResolvedValue([]);
    render(<ElectronicsShopView />);
    expect(await screen.findByTestId("electronicos-vacio")).toHaveTextContent("No hay productos con esos filtros");
    expect(screen.queryByTestId("electronicos-lista")).not.toBeInTheDocument();
  });

  it("shows the error with the message of the API and retries", async () => {
    api.getProducts.mockRejectedValueOnce(new ApiError("ERROR", "No pudimos cargar los productos.")).mockResolvedValueOnce([product("a")]);
    render(<ElectronicsShopView />);
    expect(await screen.findByTestId("electronicos-error")).toHaveTextContent("No pudimos cargar los productos.");

    await userEvent.click(screen.getByTestId("electronicos-reintentar"));
    expect(await screen.findByTestId("electronicos-tarjeta-a")).toBeInTheDocument();
  });
});
