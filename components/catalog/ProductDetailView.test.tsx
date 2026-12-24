import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ProductDetailDto } from "@/lib/api/types";
import { readCart } from "@/lib/cart/cart";
import { ProductDetailView } from "./ProductDetailView";

const api = vi.hoisted(() => ({ getProduct: vi.fn() }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const detail = (change: Partial<ProductDetailDto> = {}): ProductDetailDto => ({
  id: "p1", name: "Videoportero para casa", model: "KC-1", category: "VideoIntercom", categoryName: "Videoporteros", brandId: "b1", brandName: "Kocom",
  price: 6500, installationIncluded: true, installMinutes: 90, available: true, propertyTypes: ["House"], description: "Mira quién toca.", includes: "Pantalla y estación",
  warranty: "6 meses", images: [{ id: "i1", url: "http://x/1.png" }, { id: "i2", url: "http://x/2.png" }], ...change,
});

beforeEach(() => {
  api.getProduct.mockReset();
  push.mockReset();
  window.localStorage.clear();
});

describe("ProductDetailView", () => {
  it("shows name, brand and model, price, installation, description, includes and warranty", async () => {
    api.getProduct.mockResolvedValue(detail());
    render(<ProductDetailView id="p1" />);
    expect(screen.getByTestId("equipo-cargando")).toBeInTheDocument();

    expect(await screen.findByTestId("equipo-nombre")).toHaveTextContent("Videoportero para casa");
    expect(screen.getByTestId("equipo-marca-modelo")).toHaveTextContent("Kocom KC-1");
    expect(screen.getByTestId("equipo-precio")).toHaveTextContent("RD$6,500");
    expect(screen.getByTestId("equipo-instalacion-incluida")).toHaveTextContent("Instalación incluida");
    expect(screen.getByTestId("equipo-instalacion-incluida")).not.toHaveTextContent(/distancia/i);
    expect(screen.getByTestId("equipo-descripcion")).toHaveTextContent("Mira quién toca.");
    expect(screen.getByTestId("equipo-incluye")).toHaveTextContent("Pantalla y estación");
    expect(screen.getByTestId("equipo-instalacion")).toHaveTextContent("90 min");
    expect(screen.getByTestId("equipo-garantia")).toHaveTextContent("6 meses");
    expect(screen.getByTestId("equipo-volver")).toHaveAttribute("href", "/equipos");
  });

  it("does not invent the warranty nor show «0 min» when they are not defined", async () => {
    api.getProduct.mockResolvedValue(detail({ warranty: null, installMinutes: 0, includes: null, description: null }));
    render(<ProductDetailView id="p1" />);
    await screen.findByTestId("equipo-nombre");

    expect(screen.queryByTestId("equipo-garantia")).not.toBeInTheDocument();
    expect(screen.queryByTestId("equipo-instalacion")).not.toBeInTheDocument();
    expect(screen.queryByTestId("equipo-incluye")).not.toBeInTheDocument();
    expect(screen.queryByText(/0 min/)).not.toBeInTheDocument();
  });

  it("shows the main image and changes it with the thumbnails", async () => {
    api.getProduct.mockResolvedValue(detail());
    render(<ProductDetailView id="p1" />);

    expect(await screen.findByTestId("equipo-imagen-principal")).toHaveAttribute("src", "http://x/1.png");
    await userEvent.click(screen.getByTestId("equipo-miniatura-i2"));
    expect(screen.getByTestId("equipo-imagen-principal")).toHaveAttribute("src", "http://x/2.png");
  });

  it("keeps the quantity between 1 and 10", async () => {
    api.getProduct.mockResolvedValue(detail());
    render(<ProductDetailView id="p1" />);
    await screen.findByTestId("equipo-nombre");

    expect(screen.getByTestId("equipo-cantidad")).toHaveTextContent("1");
    expect(screen.getByTestId("equipo-cantidad-menos")).toBeDisabled();
    for (let i = 0; i < 12; i++) if (!(screen.getByTestId("equipo-cantidad-mas") as HTMLButtonElement).disabled) await userEvent.click(screen.getByTestId("equipo-cantidad-mas"));
    expect(screen.getByTestId("equipo-cantidad")).toHaveTextContent("10");
    expect(screen.getByTestId("equipo-cantidad-mas")).toBeDisabled();
  });

  it("adds the quantity to the cart in the browser and says so", async () => {
    api.getProduct.mockResolvedValue(detail());
    render(<ProductDetailView id="p1" />);
    await screen.findByTestId("equipo-nombre");

    await userEvent.click(screen.getByTestId("equipo-cantidad-mas"));
    await userEvent.click(screen.getByTestId("equipo-agregar"));

    expect(readCart()).toEqual([{ id: "p1", quantity: 2 }]);
    expect(screen.getByTestId("equipo-agregado")).toHaveTextContent("Agregado al carrito");
  });

  it("021: «Ordenar» adds the quantity to the cart and goes to the cart", async () => {
    api.getProduct.mockResolvedValue(detail());
    render(<ProductDetailView id="p1" />);
    const order = await screen.findByTestId("equipo-ordenar");

    expect(order).toBeEnabled();
    expect(order).toHaveTextContent("Ordenar");
    expect(order).not.toHaveTextContent("Disponible pronto");
    await userEvent.click(screen.getByTestId("equipo-cantidad-mas"));
    await userEvent.click(order);

    expect(readCart()).toEqual([{ id: "p1", quantity: 2 }]);
    expect(push).toHaveBeenCalledWith("/carrito");
  });

  it("does not allow ordering nor adding a sold out product", async () => {
    api.getProduct.mockResolvedValue(detail({ available: false }));
    render(<ProductDetailView id="p1" />);

    expect(await screen.findByTestId("equipo-agotado")).toHaveTextContent("Agotado");
    expect(screen.getByTestId("equipo-ordenar")).toBeDisabled();
    expect(screen.getByTestId("equipo-agregar")).toBeDisabled();
    expect(push).not.toHaveBeenCalled();
  });

  it("says the product was not found", async () => {
    api.getProduct.mockRejectedValue(new ApiError("PRODUCTO_NO_ENCONTRADO", "No encontramos ese equipo."));
    render(<ProductDetailView id="x" />);
    expect(await screen.findByTestId("equipo-no-encontrado")).toHaveTextContent("No encontramos ese equipo");
    expect(screen.getByTestId("equipo-volver")).toHaveAttribute("href", "/equipos");
  });

  it("shows other errors with a retry", async () => {
    api.getProduct.mockRejectedValueOnce(new ApiError("ERROR", "Falló.")).mockResolvedValueOnce(detail());
    render(<ProductDetailView id="p1" />);
    expect(await screen.findByTestId("equipo-error")).toHaveTextContent("Falló.");
    await userEvent.click(screen.getByTestId("equipo-reintentar"));
    expect(await screen.findByTestId("equipo-nombre")).toBeInTheDocument();
  });
});
