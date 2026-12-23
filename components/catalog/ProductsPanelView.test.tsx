import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ProductAdminDto } from "@/lib/api/types";
import { ProductsPanelView } from "./ProductsPanelView";

const api = vi.hoisted(() => ({ getPanelProducts: vi.fn(), updateProduct: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const product = (id: string, change: Partial<ProductAdminDto> = {}): ProductAdminDto => ({
  id, area: "Intercom", name: `Equipo ${id}`, model: "M", category: "VideoIntercom", categoryName: "Videoporteros", brandId: "b1", brandName: "Kocom", price: 6500,
  stock: 8, installMinutes: 60, isActive: true, description: "d", includes: null, propertyTypes: ["House"], usage: null, condition: null,
  photos: [{ id: "f1", url: "http://x/1.png" }], ...change,
});

beforeEach(() => {
  api.getPanelProducts.mockReset();
  api.updateProduct.mockReset();
});

describe("ProductsPanelView", () => {
  it("lists every product, also the inactive ones, with brand, price, stock, installation and state", async () => {
    api.getPanelProducts.mockResolvedValue([product("a"), product("b", { stock: 0 }), product("c", { isActive: false, installMinutes: 0, brandName: null })]);
    render(<ProductsPanelView />);
    expect(screen.getByTestId("catalogo-cargando")).toBeInTheDocument();

    expect(await screen.findByTestId("catalogo-fila-a")).toHaveTextContent("Kocom");
    expect(screen.getByTestId("catalogo-fila-a")).toHaveTextContent("RD$6,500");
    expect(screen.getByTestId("catalogo-fila-a")).toHaveTextContent("60 min");
    expect(screen.getByTestId("catalogo-estado-a")).toHaveTextContent("Activo");
    expect(screen.getByTestId("catalogo-estado-b")).toHaveTextContent("Agotado");
    expect(screen.getByTestId("catalogo-estado-c")).toHaveTextContent("Inactivo");
    expect(screen.getByTestId("catalogo-nombre-a")).toHaveAttribute("href", "/panel/catalogo/a");
    expect(screen.getByTestId("catalogo-agregar")).toHaveAttribute("href", "/panel/catalogo/nuevo");
    expect(api.getPanelProducts).toHaveBeenCalledWith("Intercom");
  });

  it("filters by name or model as the person types", async () => {
    api.getPanelProducts.mockResolvedValue([product("a"), product("b", { name: "Cerradura", model: "ZZ" })]);
    render(<ProductsPanelView />);
    await screen.findByTestId("catalogo-fila-a");

    await userEvent.type(screen.getByTestId("catalogo-buscar"), "cerra");
    expect(screen.queryByTestId("catalogo-fila-a")).not.toBeInTheDocument();
    expect(screen.getByTestId("catalogo-fila-b")).toBeInTheDocument();
  });

  it("deactivates a product with the same data and the state changes", async () => {
    api.getPanelProducts.mockResolvedValue([product("a")]);
    api.updateProduct.mockResolvedValue(product("a", { isActive: false }));
    render(<ProductsPanelView />);

    await userEvent.click(await screen.findByTestId("catalogo-alternar-a"));

    expect(api.updateProduct).toHaveBeenCalledWith("a", expect.objectContaining({ area: "Intercom", name: "Equipo a", price: 6500, stock: 8, isActive: false, photoIds: ["f1"], category: "VideoIntercom", brandId: "b1" }));
    expect(await screen.findByTestId("catalogo-estado-a")).toHaveTextContent("Inactivo");
    expect(screen.getByTestId("catalogo-alternar-a")).toHaveTextContent("Activar");
  });

  it("shows the error of the API if the product cannot be activated", async () => {
    api.getPanelProducts.mockResolvedValue([product("a", { isActive: false })]);
    api.updateProduct.mockRejectedValue(new ApiError("PRODUCTO_INVALIDO", "Revisa el producto."));
    render(<ProductsPanelView />);

    await userEvent.click(await screen.findByTestId("catalogo-alternar-a"));

    expect(await screen.findByTestId("catalogo-alternar-error")).toHaveTextContent("Revisa el producto.");
    expect(screen.getByTestId("catalogo-estado-a")).toHaveTextContent("Inactivo");
  });

  it("shows the empty state and the error with a retry", async () => {
    api.getPanelProducts.mockResolvedValueOnce([]);
    const { unmount } = render(<ProductsPanelView />);
    expect(await screen.findByTestId("catalogo-vacio")).toBeInTheDocument();
    unmount();

    api.getPanelProducts.mockRejectedValueOnce(new ApiError("ERROR", "Falló.")).mockResolvedValueOnce([product("a")]);
    render(<ProductsPanelView />);
    expect(await screen.findByTestId("catalogo-error")).toHaveTextContent("Falló.");
    await userEvent.click(screen.getByTestId("catalogo-reintentar"));
    expect(await screen.findByTestId("catalogo-fila-a")).toBeInTheDocument();
  });
});
