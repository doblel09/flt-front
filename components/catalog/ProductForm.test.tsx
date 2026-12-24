import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ProductAdminDto } from "@/lib/api/types";
import { ProductForm } from "./ProductForm";

const api = vi.hoisted(() => ({ getPanelProduct: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(), getBrands: vi.fn(), uploadProductPhoto: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const existing: ProductAdminDto = {
  id: "p1", area: "Intercom", name: "Videoportero", model: "KC-1", category: "VideoIntercom", categoryName: "Videoporteros", brandId: "b1", brandName: "Kocom", price: 6500,
  stock: 8, installMinutes: 60, isActive: true, description: "Desc", includes: "Pantalla", propertyTypes: ["House", "Building"], usage: null, condition: null,
  photos: [{ id: "f1", url: "http://x/1.png" }, { id: "f2", url: "http://x/2.png" }],
};

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  push.mockReset();
  api.getBrands.mockResolvedValue([{ id: "b1", name: "Kocom", isActive: true }, { id: "b2", name: "Golmar", isActive: true }, { id: "b3", name: "Vieja", isActive: false }]);
});

describe("ProductForm", () => {
  it("fills the form with the product and links to its page on the web", async () => {
    api.getPanelProduct.mockResolvedValue(existing);
    render(<ProductForm id="p1" />);

    expect(await screen.findByTestId("producto-nombre")).toHaveValue("Videoportero");
    expect(screen.getByTestId("producto-modelo")).toHaveValue("KC-1");
    expect(screen.getByTestId("producto-marca")).toHaveValue("b1");
    expect(screen.getByTestId("producto-categoria")).toHaveValue("VideoIntercom");
    expect(screen.getByTestId("producto-precio")).toHaveValue(6500);
    expect(screen.getByTestId("producto-existencia")).toHaveValue(8);
    expect(screen.getByTestId("producto-minutos")).toHaveValue(60);
    expect(screen.getByTestId("producto-descripcion")).toHaveValue("Desc");
    expect(screen.getByTestId("producto-incluye")).toHaveValue("Pantalla");
    expect(screen.getByTestId("producto-inmueble-House")).toBeChecked();
    expect(screen.getByTestId("producto-inmueble-Apartment")).not.toBeChecked();
    expect(screen.getByTestId("producto-activo")).toBeChecked();
    expect(screen.getByTestId("producto-ver")).toHaveAttribute("href", "/equipos/p1");
    expect(screen.getByTestId("producto-foto-f1")).toHaveAttribute("src", "http://x/1.png");
    expect(screen.queryByText("Vieja")).not.toBeInTheDocument();
  });

  it("TIE-10: intercom keeps the brand as a list, sends brandId and never brandName, and does not ask for electronics", async () => {
    api.getPanelProduct.mockResolvedValue(existing);
    api.updateProduct.mockResolvedValue(existing);
    render(<ProductForm id="p1" />);
    const brand = await screen.findByTestId("producto-marca");

    expect(brand.tagName).toBe("SELECT");
    expect(screen.queryByTestId("producto-marca-ayuda")).not.toBeInTheDocument();
    await userEvent.selectOptions(brand, "b2");
    await userEvent.click(screen.getByTestId("producto-guardar"));

    const body = api.updateProduct.mock.calls[0][1];
    expect(body.brandId).toBe("b2");
    expect(body).not.toHaveProperty("brandName");
  });

  it("saves the changes keeping the photos and says so", async () => {
    api.getPanelProduct.mockResolvedValue(existing);
    api.updateProduct.mockResolvedValue({ ...existing, price: 7000 });
    render(<ProductForm id="p1" />);
    const price = await screen.findByTestId("producto-precio");

    await userEvent.clear(price);
    await userEvent.type(price, "7000");
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(api.updateProduct).toHaveBeenCalledWith("p1", {
      area: "Intercom", name: "Videoportero", model: "KC-1", category: "VideoIntercom", brandId: "b1", price: 7000, stock: 8, installMinutes: 60, isActive: true,
      description: "Desc", includes: "Pantalla", propertyTypes: ["House", "Building"], usage: null, condition: null, photoIds: ["f1", "f2"],
    });
    expect(await screen.findByTestId("producto-guardado")).toHaveTextContent("Producto guardado");
  });

  it("creates a product and goes back to the catalog", async () => {
    api.createProduct.mockResolvedValue(existing);
    render(<ProductForm />);
    await screen.findByTestId("producto-nombre");
    expect(screen.queryByTestId("producto-ver")).not.toBeInTheDocument();

    await userEvent.type(screen.getByTestId("producto-nombre"), "  Nuevo equipo ");
    await userEvent.selectOptions(screen.getByTestId("producto-categoria"), "AudioIntercom");
    await userEvent.type(screen.getByTestId("producto-precio"), "1500.50");
    await userEvent.type(screen.getByTestId("producto-existencia"), "3");
    await userEvent.type(screen.getByTestId("producto-minutos"), "45");
    await userEvent.click(screen.getByTestId("producto-inmueble-Apartment"));
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(api.createProduct).toHaveBeenCalledWith(expect.objectContaining({
      area: "Intercom", name: "Nuevo equipo", model: null, category: "AudioIntercom", brandId: null, price: 1500.5, stock: 3, installMinutes: 45, isActive: false,
      propertyTypes: ["Apartment"], photoIds: [],
    }));
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/panel/catalogo"));
  });

  it("offers the «Repuestos» category and saves it", async () => {
    api.createProduct.mockResolvedValue(existing);
    render(<ProductForm />);
    await screen.findByTestId("producto-nombre");

    expect(screen.getByRole("option", { name: "Repuestos" })).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("producto-nombre"), "Fuente de poder");
    await userEvent.selectOptions(screen.getByTestId("producto-categoria"), "SparePart");
    await userEvent.type(screen.getByTestId("producto-precio"), "2000");
    await userEvent.type(screen.getByTestId("producto-existencia"), "5");
    await userEvent.type(screen.getByTestId("producto-minutos"), "0");
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(api.createProduct).toHaveBeenCalledWith(expect.objectContaining({ name: "Fuente de poder", category: "SparePart", price: 2000 }));
  });

  it("marks the missing and invalid fields without calling the API", async () => {
    render(<ProductForm />);
    await screen.findByTestId("producto-nombre");

    await userEvent.type(screen.getByTestId("producto-precio"), "-5");
    await userEvent.type(screen.getByTestId("producto-existencia"), "1.5");
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(screen.getByTestId("producto-nombre-error")).toBeInTheDocument();
    expect(screen.getByTestId("producto-categoria-error")).toBeInTheDocument();
    expect(screen.getByTestId("producto-precio-error")).toBeInTheDocument();
    expect(screen.getByTestId("producto-existencia-error")).toBeInTheDocument();
    expect(screen.getByTestId("producto-minutos-error")).toBeInTheDocument();
    expect(api.createProduct).not.toHaveBeenCalled();
  });

  it("does not publish a product without price", async () => {
    render(<ProductForm />);
    await screen.findByTestId("producto-nombre");
    await userEvent.type(screen.getByTestId("producto-nombre"), "X");
    await userEvent.selectOptions(screen.getByTestId("producto-categoria"), "AudioIntercom");
    await userEvent.type(screen.getByTestId("producto-precio"), "0");
    await userEvent.type(screen.getByTestId("producto-existencia"), "1");
    await userEvent.type(screen.getByTestId("producto-minutos"), "0");
    await userEvent.click(screen.getByTestId("producto-activo"));
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(screen.getByTestId("producto-precio-error")).toBeInTheDocument();
    expect(api.createProduct).not.toHaveBeenCalled();
  });

  it("shows the error of the API and keeps what was typed", async () => {
    api.getPanelProduct.mockResolvedValue(existing);
    api.updateProduct.mockRejectedValue(new ApiError("PRODUCTO_INVALIDO", "Revisa el producto."));
    render(<ProductForm id="p1" />);
    await screen.findByTestId("producto-nombre");

    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(await screen.findByTestId("producto-error")).toHaveTextContent("Revisa el producto.");
    expect(screen.getByTestId("producto-nombre")).toHaveValue("Videoportero");
  });

  it("uploads a photo to the product endpoint and sends its id when saving", async () => {
    api.getPanelProduct.mockResolvedValue({ ...existing, photos: [] });
    api.uploadProductPhoto.mockResolvedValue({ id: "new1", fileName: "foto.png", contentType: "image/png", size: 10, purpose: "ProductPhoto" });
    api.updateProduct.mockResolvedValue(existing);
    render(<ProductForm id="p1" />);
    await screen.findByTestId("producto-nombre");

    await userEvent.upload(screen.getByTestId("fotos-input"), new File(["x"], "foto.png", { type: "image/png" }));
    await vi.waitFor(() => expect(screen.getByTestId("fotos-foto-foto.png")).toHaveAttribute("data-status", "ready"));
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(api.uploadProductPhoto).toHaveBeenCalled();
    expect(api.updateProduct).toHaveBeenCalledWith("p1", expect.objectContaining({ photoIds: ["new1"] }));
  });

  it("says the product was not found", async () => {
    api.getPanelProduct.mockRejectedValue(new ApiError("PRODUCTO_NO_ENCONTRADO", "No encontramos ese producto."));
    render(<ProductForm id="x" />);
    expect(await screen.findByTestId("producto-error")).toHaveTextContent("No encontramos ese producto.");
  });
});
