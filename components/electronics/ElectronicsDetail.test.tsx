import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ProductDetailDto } from "@/lib/api/types";
import { ProductDetailView } from "@/components/catalog/ProductDetailView";

const api = vi.hoisted(() => ({ getProduct: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const detail = (change: Partial<ProductDetailDto> = {}): ProductDetailDto => ({
  id: "p1", name: "Laptop Lenovo", model: "X1", category: "Laptop", categoryName: "Laptops", brandId: "b1", brandName: "Lenovo", price: 32000,
  installationIncluded: false, installMinutes: 0, available: true, propertyTypes: [], description: "Procesador, memoria y disco", includes: null,
  warranty: "30 días de garantía.", images: [{ id: "i1", url: "http://x/1.png" }], usage: "Used", condition: "Batería al 80 %", ...change,
});

beforeEach(() => api.getProduct.mockReset());

describe("ProductDetailView de electrónicos", () => {
  it("TIE-06: a used product shows its condition before ordering, with price, payment and the way back to the shop", async () => {
    api.getProduct.mockResolvedValue(detail());
    render(<ProductDetailView id="p1" kind="electronics" />);
    expect(screen.getByTestId("electronico-cargando")).toBeInTheDocument();

    expect(await screen.findByTestId("electronico-nombre")).toHaveTextContent("Laptop Lenovo");
    expect(screen.getByTestId("electronico-marca-modelo")).toHaveTextContent("Lenovo X1");
    expect(screen.getByTestId("electronico-precio")).toHaveTextContent("RD$32,000");
    expect(screen.getByTestId("electronico-estado")).toHaveTextContent("Usado. Batería al 80 %");
    expect(screen.getByTestId("electronico-descripcion")).toHaveTextContent("Procesador, memoria y disco");
    expect(screen.getByTestId("electronico-garantia")).toHaveTextContent("30 días");
    expect(screen.getByTestId("electronico-pago")).toHaveTextContent("Efectivo o transferencia, al recoger");
    expect(screen.getByTestId("electronico-volver")).toHaveAttribute("href", "/electronicos");
    expect(screen.getByTestId("electronico-volver")).toHaveTextContent("Volver a la tienda");
  });

  it("a new product says Nuevo and shows no condition, and nothing about installation", async () => {
    api.getProduct.mockResolvedValue(detail({ usage: "New", condition: null, warranty: null }));
    render(<ProductDetailView id="p1" kind="electronics" />);

    expect(await screen.findByTestId("electronico-estado")).toHaveTextContent(/^Nuevo$/);
    expect(screen.queryByTestId("electronico-garantia")).not.toBeInTheDocument();
    expect(screen.queryByTestId("electronico-instalacion-incluida")).not.toBeInTheDocument();
    expect(screen.queryByTestId("electronico-instalacion")).not.toBeInTheDocument();
  });

  it("does not offer the cart yet: the order action says it is coming soon", async () => {
    api.getProduct.mockResolvedValue(detail());
    render(<ProductDetailView id="p1" kind="electronics" />);

    const order = await screen.findByTestId("electronico-ordenar");
    expect(order).toBeDisabled();
    expect(order).toHaveTextContent("Disponible pronto");
    expect(screen.queryByTestId("electronico-agregar")).not.toBeInTheDocument();
  });

  it("an equipment id is not found here, and an electronic is not found in the equipment page", async () => {
    api.getProduct.mockResolvedValue(detail({ usage: null, condition: null }));
    const { unmount } = render(<ProductDetailView id="p1" kind="electronics" />);
    expect(await screen.findByTestId("electronico-no-encontrado")).toBeInTheDocument();
    unmount();

    api.getProduct.mockResolvedValue(detail());
    render(<ProductDetailView id="p1" />);
    expect(await screen.findByTestId("equipo-no-encontrado")).toBeInTheDocument();
  });

  it("shows the message of the API when the product is not found", async () => {
    api.getProduct.mockRejectedValueOnce(new ApiError("PRODUCTO_NO_ENCONTRADO", "No encontramos ese producto."));
    render(<ProductDetailView id="x" kind="electronics" />);

    expect(await screen.findByTestId("electronico-no-encontrado")).toHaveTextContent("No encontramos ese producto.");
  });

  it("shows the error with a retry button when loading fails", async () => {
    api.getProduct.mockRejectedValueOnce(new ApiError("ERROR", "Falló."));
    render(<ProductDetailView id="x" kind="electronics" />);

    expect(await screen.findByTestId("electronico-error")).toHaveTextContent("Falló.");
    expect(screen.getByTestId("electronico-reintentar")).toBeInTheDocument();
  });
});
