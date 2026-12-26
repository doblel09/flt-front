import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ProductAdminDto } from "@/lib/api/types";
import { ProductForm } from "./ProductForm";

const api = vi.hoisted(() => ({ getPanelProduct: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(), getBrands: vi.fn(), getPanelProducts: vi.fn(), uploadProductPhoto: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const existing = (change: Partial<ProductAdminDto> = {}): ProductAdminDto => ({
  id: "p1", area: "Intercom", name: "Central", model: "C-1", category: "AudioIntercom", categoryName: "Intercoms de audio", brandId: "b1", brandName: "Kocom", price: 6500,
  stock: 8, installMinutes: 60, isActive: true, description: "Desc", includes: null, propertyTypes: ["Building"], usage: null, condition: null, photos: [], ...change,
});

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  push.mockReset();
  api.getBrands.mockResolvedValue([{ id: "b1", name: "Kocom", isActive: true }]);
  api.getPanelProducts.mockResolvedValue([]);
});

describe("ProductForm — capacidad (CAP-01, CAP-02)", () => {
  it("shows the optional field with its help and empty when the product has no capacity", async () => {
    api.getPanelProduct.mockResolvedValue(existing());
    render(<ProductForm id="p1" />);

    const field = await screen.findByTestId("producto-capacidad");
    expect(field).toHaveValue(null);
    expect(screen.getByLabelText(/Capacidad \(apartamentos\)/)).toBe(field);
    expect(screen.getByText("(opcional)")).toBeInTheDocument();
    expect(screen.getByTestId("producto-capacidad-ayuda")).toHaveTextContent("Solo para centrales. Déjalo vacío si el equipo no es una central (por ejemplo, un teléfono).");
  });

  it("is not shown for electronics", async () => {
    api.getPanelProduct.mockResolvedValue(existing({ area: "Electronics", usage: "New", category: "Mobile", installMinutes: 0, propertyTypes: [] }));
    render(<ProductForm id="p1" />);
    await screen.findByTestId("producto-nombre");
    expect(screen.queryByTestId("producto-capacidad")).not.toBeInTheDocument();
  });

  it("loads the saved capacity and sends the changed one", async () => {
    api.getPanelProduct.mockResolvedValue(existing({ apartmentCapacity: 60 }));
    api.updateProduct.mockResolvedValue(existing({ apartmentCapacity: 120 }));
    render(<ProductForm id="p1" />);
    const field = await screen.findByTestId("producto-capacidad");
    expect(field).toHaveValue(60);

    await userEvent.clear(field);
    await userEvent.type(field, "120");
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(api.updateProduct.mock.calls[0][1]).toMatchObject({ area: "Intercom", apartmentCapacity: 120 });
  });

  it("clearing the field removes the capacity (sends none)", async () => {
    api.getPanelProduct.mockResolvedValue(existing({ apartmentCapacity: 60 }));
    api.updateProduct.mockResolvedValue(existing());
    render(<ProductForm id="p1" />);

    await userEvent.clear(await screen.findByTestId("producto-capacidad"));
    await userEvent.click(screen.getByTestId("producto-guardar"));

    const body = api.updateProduct.mock.calls[0][1];
    expect(body.apartmentCapacity ?? null).toBeNull();
  });

  it("does not save 0, 1000 or text and shows «Escribe un número entre 1 y 999.»", async () => {
    api.getPanelProduct.mockResolvedValue(existing());
    render(<ProductForm id="p1" />);
    const field = await screen.findByTestId("producto-capacidad");

    for (const bad of ["0", "1000", "12000"]) {
      await userEvent.clear(field);
      await userEvent.type(field, bad);
      await userEvent.click(screen.getByTestId("producto-guardar"));
      expect(screen.getByTestId("producto-capacidad-error")).toHaveTextContent("Escribe un número entre 1 y 999.");
    }
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(api.updateProduct).not.toHaveBeenCalled();
  });

  it("sends the capacity when creating an intercom product", async () => {
    api.createProduct.mockResolvedValue(existing());
    render(<ProductForm />);
    await userEvent.type(await screen.findByTestId("producto-nombre"), "Central nueva");
    await userEvent.selectOptions(screen.getByTestId("producto-categoria"), "AudioIntercom");
    await userEvent.type(screen.getByTestId("producto-precio"), "5000");
    await userEvent.type(screen.getByTestId("producto-existencia"), "3");
    await userEvent.type(screen.getByTestId("producto-minutos"), "60");
    await userEvent.type(screen.getByTestId("producto-capacidad"), "24");
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(api.createProduct.mock.calls[0][0]).toMatchObject({ area: "Intercom", apartmentCapacity: 24 });
  });

  it("shows the server error for the capacity field (PRODUCTO_INVALIDO)", async () => {
    api.getPanelProduct.mockResolvedValue(existing());
    api.updateProduct.mockRejectedValue(new ApiError("PRODUCTO_INVALIDO", "Revisa los datos del producto.", undefined, { fields: ["apartmentCapacity"] }));
    render(<ProductForm id="p1" />);
    await userEvent.type(await screen.findByTestId("producto-capacidad"), "24");
    await userEvent.click(screen.getByTestId("producto-guardar"));

    expect(await screen.findByTestId("producto-capacidad-error")).toHaveTextContent("Escribe un número entre 1 y 999.");
  });
});
