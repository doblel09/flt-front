import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductAdminDto } from "@/lib/api/types";
import { ProductForm } from "@/components/catalog/ProductForm";

const api = vi.hoisted(() => ({ getPanelProduct: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(), getBrands: vi.fn(), getPanelProducts: vi.fn(), uploadProductPhoto: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const existing: ProductAdminDto = {
  id: "e1", area: "Electronics", name: "Laptop", model: "X1", category: "Laptop", categoryName: "Laptops", brandId: null, brandName: "Lenovo", price: 32000,
  stock: 1, installMinutes: 0, isActive: true, description: "Corta", includes: null, propertyTypes: [], usage: "Used", condition: "Un rayón",
  photos: [{ id: "f1", url: "http://x/1.png" }],
};

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  push.mockReset();
  api.getBrands.mockResolvedValue([{ id: "b1", name: "Kocom", isActive: true }]);
  api.getPanelProducts.mockResolvedValue([]);
});

describe("ProductForm de electrónicos", () => {
  it("has the fields of the design and none of installation or property types", async () => {
    render(<ProductForm area="Electronics" />);

    expect(await screen.findByTestId("producto-nombre")).toBeInTheDocument();
    expect(screen.getByTestId("producto-titulo")).toHaveTextContent("Agregar producto");
    for (const id of ["marca", "modelo", "categoria", "precio", "existencia", "estado", "descripcion", "activo", "guardar"]) expect(screen.getByTestId(`producto-${id}`)).toBeInTheDocument();
    expect(screen.queryByTestId("producto-minutos")).not.toBeInTheDocument();
    expect(screen.queryByTestId("producto-incluye")).not.toBeInTheDocument();
    expect(screen.queryByTestId("producto-inmueble-House")).not.toBeInTheDocument();
    expect(screen.getByTestId("producto-volver")).toHaveAttribute("href", "/panel/catalogo?area=electronicos");
  });

  it("TIE-06: the condition shows only for used products and the state is chosen", async () => {
    render(<ProductForm area="Electronics" />);
    await screen.findByTestId("producto-estado");
    expect(screen.queryByTestId("producto-condicion")).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByTestId("producto-estado"), "Used");
    expect(screen.getByTestId("producto-condicion")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByTestId("producto-estado"), "New");
    expect(screen.queryByTestId("producto-condicion")).not.toBeInTheDocument();
  });

  it("TIE-06: a used product without a condition is not sent, even with spaces, and says why", async () => {
    render(<ProductForm area="Electronics" />);
    await userEvent.type(await screen.findByTestId("producto-nombre"), "Laptop");
    await userEvent.type(screen.getByTestId("producto-precio"), "32000");
    await userEvent.type(screen.getByTestId("producto-existencia"), "1");
    await userEvent.selectOptions(screen.getByTestId("producto-estado"), "Used");
    await userEvent.type(screen.getByTestId("producto-condicion"), "   ");

    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(screen.getByTestId("producto-condicion-error")).toHaveTextContent("Describe la condición del producto usado.");
    expect(api.createProduct).not.toHaveBeenCalled();
  });

  it("asks for the state before saving", async () => {
    render(<ProductForm area="Electronics" />);
    await userEvent.type(await screen.findByTestId("producto-nombre"), "Laptop");
    await userEvent.type(screen.getByTestId("producto-precio"), "32000");
    await userEvent.type(screen.getByTestId("producto-existencia"), "1");

    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(screen.getByTestId("producto-estado-error")).toHaveTextContent("Elige si es nuevo o usado.");
    expect(api.createProduct).not.toHaveBeenCalled();
  });

  it("creates a used electronic in the Electronics area, with 0 install minutes and no property types, and goes back to its tab", async () => {
    api.createProduct.mockResolvedValue(existing);
    render(<ProductForm area="Electronics" />);
    await userEvent.type(await screen.findByTestId("producto-nombre"), "  Laptop ");
    await userEvent.selectOptions(screen.getByTestId("producto-categoria"), "Laptop");
    await userEvent.type(screen.getByTestId("producto-precio"), "32000");
    await userEvent.type(screen.getByTestId("producto-existencia"), "1");
    await userEvent.selectOptions(screen.getByTestId("producto-estado"), "Used");
    await userEvent.type(screen.getByTestId("producto-condicion"), " Un rayón ");
    await userEvent.click(screen.getByTestId("producto-activo"));

    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(api.createProduct).toHaveBeenCalledWith({
      area: "Electronics", name: "Laptop", model: null, category: "Laptop", brandName: null, price: 32000, stock: 1, installMinutes: 0, isActive: true,
      description: null, includes: null, propertyTypes: [], usage: "Used", condition: "Un rayón", photoIds: [],
    });
    expect(push).toHaveBeenCalledWith("/panel/catalogo?area=electronicos");
  });

  it("a new product is sent without condition and without category when none is chosen", async () => {
    api.createProduct.mockResolvedValue(existing);
    render(<ProductForm area="Electronics" />);
    await userEvent.type(await screen.findByTestId("producto-nombre"), "Mando");
    await userEvent.type(screen.getByTestId("producto-precio"), "1500");
    await userEvent.type(screen.getByTestId("producto-existencia"), "3");
    await userEvent.selectOptions(screen.getByTestId("producto-estado"), "New");

    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(api.createProduct).toHaveBeenCalledWith(expect.objectContaining({ area: "Electronics", usage: "New", condition: null, category: null, isActive: false }));
  });

  it("edits a saved electronic: fills it, links to its page in the shop and keeps its area", async () => {
    api.getPanelProduct.mockResolvedValue(existing);
    api.updateProduct.mockResolvedValue({ ...existing, price: 30000 });
    render(<ProductForm id="e1" />);

    expect(await screen.findByTestId("producto-nombre")).toHaveValue("Laptop");
    expect(screen.getByTestId("producto-titulo")).toHaveTextContent("Editar producto");
    expect(screen.getByTestId("producto-estado")).toHaveValue("Used");
    expect(screen.getByTestId("producto-condicion")).toHaveValue("Un rayón");
    expect(screen.getByTestId("producto-categoria")).toHaveValue("Laptop");
    expect(screen.getByTestId("producto-ver")).toHaveAttribute("href", "/electronicos/e1");

    await userEvent.clear(screen.getByTestId("producto-precio"));
    await userEvent.type(screen.getByTestId("producto-precio"), "30000");
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(api.updateProduct).toHaveBeenCalledWith("e1", expect.objectContaining({ area: "Electronics", price: 30000, usage: "Used", condition: "Un rayón", installMinutes: 0 }));
    expect(await screen.findByTestId("producto-guardado")).toBeInTheDocument();
  });

  it("TIE-10: the brand is an optional text field with help and a limit of 50, not a list with the intercom brands", async () => {
    render(<ProductForm area="Electronics" />);
    const brand = await screen.findByTestId("producto-marca");

    expect(brand.tagName).toBe("INPUT");
    expect(brand).toHaveAttribute("maxLength", "50");
    expect(screen.getByLabelText("Marca")).toBe(brand);
    expect(screen.getByTestId("producto-marca-ayuda")).toHaveTextContent("Escribe la marca. Es opcional.");
    expect(screen.getByTestId("producto-marca-ayuda")).toHaveTextContent("Hasta 50 letras");
    expect(screen.queryByRole("option", { name: "Kocom" })).not.toBeInTheDocument();
  });

  it("TIE-10: suggests the brands already written in other electronics, without repeats, and never asks for the intercom brands", async () => {
    api.getPanelProducts.mockResolvedValue([
      { ...existing, id: "a", brandName: "Lenovo" }, { ...existing, id: "b", brandName: "Sony" }, { ...existing, id: "c", brandName: "Lenovo" }, { ...existing, id: "d", brandName: null },
    ]);
    render(<ProductForm area="Electronics" />);
    const brand = await screen.findByTestId("producto-marca");
    const options = () => [...document.querySelectorAll(`datalist[id="${brand.getAttribute("list")}"] option`)].map((o) => o.getAttribute("value"));

    await vi.waitFor(() => expect(options()).toEqual(["Lenovo", "Sony"]));
    expect(api.getPanelProducts).toHaveBeenCalledWith("Electronics");
    expect(api.getBrands).not.toHaveBeenCalled();
  });

  it("TIE-10: sends the written brand trimmed as brandName and never brandId", async () => {
    api.createProduct.mockResolvedValue(existing);
    render(<ProductForm area="Electronics" />);
    await userEvent.type(await screen.findByTestId("producto-nombre"), "Laptop");
    await userEvent.type(screen.getByTestId("producto-marca"), "  Mi marca propia ");
    await userEvent.type(screen.getByTestId("producto-precio"), "32000");
    await userEvent.type(screen.getByTestId("producto-existencia"), "1");
    await userEvent.selectOptions(screen.getByTestId("producto-estado"), "New");

    await userEvent.click(screen.getByTestId("producto-guardar"));

    const body = api.createProduct.mock.calls[0][0];
    expect(body.brandName).toBe("Mi marca propia");
    expect(body).not.toHaveProperty("brandId");
  });

  it("TIE-10: editing fills the written brand", async () => {
    api.getPanelProduct.mockResolvedValue(existing);
    api.updateProduct.mockResolvedValue(existing);
    render(<ProductForm id="e1" />);

    expect(await screen.findByTestId("producto-marca")).toHaveValue("Lenovo");
    await userEvent.click(screen.getByTestId("producto-guardar"));
    expect(api.updateProduct).toHaveBeenCalledWith("e1", expect.objectContaining({ brandName: "Lenovo" }));
    expect(api.updateProduct.mock.calls[0][1]).not.toHaveProperty("brandId");
  });
});
