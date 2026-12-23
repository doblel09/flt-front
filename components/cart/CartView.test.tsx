import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ProductDetailDto } from "@/lib/api/types";
import { addToCart, readCart } from "@/lib/cart/cart";
import { CartView } from "./CartView";

const api = vi.hoisted(() => ({ getProduct: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, back: vi.fn() }) }));

const product = (id: string, change: Partial<ProductDetailDto> = {}): ProductDetailDto => ({
  id, name: `Equipo ${id}`, model: null, category: "VideoIntercom", categoryName: "Videoporteros", brandId: null, brandName: null, price: 6500,
  installationIncluded: true, installMinutes: 60, available: true, propertyTypes: [], description: null, includes: null, warranty: null,
  images: [{ id: `i-${id}`, url: `http://x/${id}.png` }], ...change,
});

beforeEach(() => {
  window.localStorage.clear();
  push.mockReset();
  api.getProduct.mockReset();
  api.getProduct.mockImplementation(async (id: string) => product(id));
});

describe("CartView — the cart of equipment (EQU-02)", () => {
  it("is empty with a link to the catalog when there is nothing in the cart", async () => {
    render(<CartView />);

    expect(await screen.findByTestId("carrito-vacio")).toHaveTextContent("Tu carrito está vacío");
    expect(screen.getByTestId("carrito-catalogo")).toHaveAttribute("href", "/equipos");
    expect(screen.queryByTestId("carrito-continuar")).not.toBeInTheDocument();
    expect(api.getProduct).not.toHaveBeenCalled();
  });

  it("shows each line with its photo, name, price, quantity and «Instalación incluida», and the partial total", async () => {
    addToCart("a", 2);
    addToCart("b", 1);
    render(<CartView />);

    expect(await screen.findByTestId("carrito-linea-a")).toBeInTheDocument();
    expect(screen.getByTestId("carrito-nombre-a")).toHaveTextContent("Equipo a");
    expect(screen.getByTestId("carrito-imagen-a")).toHaveAttribute("src", "http://x/a.png");
    expect(screen.getByTestId("carrito-instalacion-a")).toHaveTextContent("Instalación incluida");
    expect(screen.getByTestId("carrito-cantidad-a")).toHaveTextContent("2");
    expect(screen.getByTestId("carrito-precio-a")).toHaveTextContent("RD$13,000");
    expect(screen.getByTestId("carrito-precio-b")).toHaveTextContent("RD$6,500");
    expect(screen.getByTestId("carrito-equipos")).toHaveTextContent("RD$19,500");
    expect(screen.getByTestId("carrito-distancia")).toHaveTextContent("Según tu dirección");
    expect(screen.getByTestId("carrito-subtotal")).toHaveTextContent("RD$19,500");
  });

  it("revalidates every line against the API when it opens", async () => {
    addToCart("a", 1);
    addToCart("b", 1);
    render(<CartView />);
    await screen.findByTestId("carrito-linea-b");

    expect(api.getProduct).toHaveBeenCalledWith("a");
    expect(api.getProduct).toHaveBeenCalledWith("b");
    expect(api.getProduct).toHaveBeenCalledTimes(2);
  });

  it("changes the quantity from 1 to 10 and updates the line, the total and the stored cart", async () => {
    addToCart("a", 1);
    render(<CartView />);
    await screen.findByTestId("carrito-linea-a");

    expect(screen.getByTestId("carrito-menos-a")).toBeDisabled();
    await userEvent.click(screen.getByTestId("carrito-mas-a"));
    expect(screen.getByTestId("carrito-cantidad-a")).toHaveTextContent("2");
    expect(screen.getByTestId("carrito-subtotal")).toHaveTextContent("RD$13,000");
    expect(readCart()).toEqual([{ id: "a", quantity: 2 }]);

    await userEvent.click(screen.getByTestId("carrito-menos-a"));
    expect(readCart()).toEqual([{ id: "a", quantity: 1 }]);

    for (let i = 0; i < 12; i++) if (!(screen.getByTestId("carrito-mas-a") as HTMLButtonElement).disabled) await userEvent.click(screen.getByTestId("carrito-mas-a"));
    expect(screen.getByTestId("carrito-cantidad-a")).toHaveTextContent("10");
    expect(screen.getByTestId("carrito-mas-a")).toBeDisabled();
  });

  it("removes a line, and an emptied cart shows the empty view", async () => {
    addToCart("a", 1);
    render(<CartView />);
    await screen.findByTestId("carrito-linea-a");

    await userEvent.click(screen.getByTestId("carrito-quitar-a"));

    expect(readCart()).toEqual([]);
    expect(await screen.findByTestId("carrito-vacio")).toBeInTheDocument();
  });

  it("marks an inactive or missing equipment, leaves it out of the total and does not let continue until it is removed", async () => {
    addToCart("a", 1);
    addToCart("gone", 2);
    api.getProduct.mockImplementation(async (id: string) => {
      if (id === "gone") throw new ApiError("PRODUCTO_NO_ENCONTRADO", "No encontramos ese equipo.");
      return product(id);
    });
    render(<CartView />);

    expect(await screen.findByTestId("carrito-aviso-gone")).toHaveTextContent("ya no está disponible");
    expect(screen.getByTestId("carrito-subtotal")).toHaveTextContent("RD$6,500");
    expect(screen.getByTestId("carrito-continuar")).toBeDisabled();
    expect(screen.getByTestId("carrito-bloqueado")).toBeInTheDocument();

    await userEvent.click(screen.getByTestId("carrito-quitar-gone"));

    await waitFor(() => expect(screen.getByTestId("carrito-continuar")).toBeEnabled());
    expect(screen.queryByTestId("carrito-bloqueado")).not.toBeInTheDocument();
  });

  it("marks a sold out equipment and blocks continuing", async () => {
    addToCart("a", 1);
    api.getProduct.mockResolvedValue(product("a", { available: false }));
    render(<CartView />);

    expect(await screen.findByTestId("carrito-aviso-a")).toHaveTextContent("Agotado");
    expect(screen.getByTestId("carrito-continuar")).toBeDisabled();
  });

  it("marks an equipment without installation minutes: it is not ordered online, and says to write on WhatsApp", async () => {
    addToCart("a", 1);
    api.getProduct.mockResolvedValue(product("a", { installMinutes: 0 }));
    render(<CartView />);

    expect(await screen.findByTestId("carrito-aviso-a")).toHaveTextContent("WhatsApp");
    expect(screen.getByTestId("carrito-continuar")).toBeDisabled();
  });

  it("shows loading, and an error with a retry that asks again", async () => {
    addToCart("a", 1);
    api.getProduct.mockRejectedValueOnce(new ApiError("ERROR", "Falló.")).mockImplementation(async (id: string) => product(id));
    render(<CartView />);

    expect(screen.getByTestId("carrito-cargando")).toBeInTheDocument();
    expect(await screen.findByTestId("carrito-error")).toHaveTextContent("Falló.");
    expect(screen.getByTestId("carrito-continuar")).toBeDisabled();

    await userEvent.click(screen.getByTestId("carrito-reintentar"));
    expect(await screen.findByTestId("carrito-nombre-a")).toBeInTheDocument();
    expect(screen.queryByTestId("carrito-error")).not.toBeInTheDocument();
    expect(screen.getByTestId("carrito-continuar")).toBeEnabled();
  });

  it("continues to the address step", async () => {
    addToCart("a", 1);
    render(<CartView />);
    await screen.findByTestId("carrito-linea-a");

    await userEvent.click(screen.getByTestId("carrito-continuar"));

    expect(push).toHaveBeenCalledWith("/comprar/ubicacion");
  });

  it("explains the initial payment", async () => {
    addToCart("a", 1);
    render(<CartView />);
    expect(await screen.findByTestId("carrito-pago")).toHaveTextContent("pago inicial");
  });
});
