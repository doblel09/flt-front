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
    expect(screen.queryByTestId("carrito-distancia")).not.toBeInTheDocument();
    expect(screen.queryByText(/distancia/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("carrito-subtotal")).toHaveTextContent("Subtotal");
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

// 025: la pestaña Electrónicos del carrito.
describe("CartView — the Electrónicos tab (025)", () => {
  const electronic = (id: string, change: Partial<ProductDetailDto> = {}) =>
    product(id, { name: `Laptop ${id}`, price: 32000, installationIncluded: false, installMinutes: 0, usage: "Used", condition: "Batería al 80 %", ...change });

  beforeEach(() => {
    window.history.replaceState({}, "", "/carrito");
    api.getProduct.mockImplementation(async (id: string) => (id.startsWith("t") ? electronic(id) : product(id)));
  });

  it("has the two tabs, starts on Equipos and keeps each purchase apart", async () => {
    addToCart("a", 1);
    addToCart("t1", 2, "electronics");
    render(<CartView />);

    expect(await screen.findByTestId("carrito-linea-a")).toBeInTheDocument();
    expect(screen.getByTestId("carrito-pestana-equipos")).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByTestId("carrito-linea-t1")).not.toBeInTheDocument();
    expect(api.getProduct).not.toHaveBeenCalledWith("t1");

    await userEvent.click(screen.getByTestId("carrito-pestana-electronicos"));

    expect(await screen.findByTestId("carrito-linea-t1")).toBeInTheDocument();
    expect(screen.queryByTestId("carrito-linea-a")).not.toBeInTheDocument();
    expect(screen.getByTestId("carrito-estado-t1")).toHaveTextContent("Usado · Para recoger");
    expect(screen.queryByTestId("carrito-instalacion-t1")).not.toBeInTheDocument();
    expect(screen.queryByTestId("carrito-distancia")).not.toBeInTheDocument();
    expect(screen.getByTestId("carrito-electronicos")).toHaveTextContent("RD$64,000");
    expect(screen.getByTestId("carrito-subtotal")).toHaveTextContent("Total");
    expect(screen.getByTestId("carrito-subtotal")).toHaveTextContent("RD$64,000");
    expect(screen.getByTestId("carrito-volver")).toHaveAttribute("href", "/electronicos");
  });

  it("revalidates each electronic against the API when its tab opens", async () => {
    addToCart("t1", 1, "electronics");
    render(<CartView />);
    await userEvent.click(screen.getByTestId("carrito-pestana-electronicos"));
    await screen.findByTestId("carrito-nombre-t1");

    expect(api.getProduct).toHaveBeenCalledWith("t1");
    expect(screen.getByTestId("carrito-nombre-t1")).toHaveTextContent("Laptop t1");
  });

  it("opens on Electrónicos when there are only electronics, and the tab can be asked in the address", async () => {
    addToCart("t1", 1, "electronics");
    const { unmount } = render(<CartView />);
    expect(await screen.findByTestId("carrito-linea-t1")).toBeInTheDocument();
    unmount();

    addToCart("a", 1);
    window.history.replaceState({}, "", "/carrito?pestana=electronicos");
    render(<CartView />);
    expect(await screen.findByTestId("carrito-linea-t1")).toBeInTheDocument();
  });

  it("an empty tab offers its own shop: electronics go to /electronicos", async () => {
    addToCart("a", 1);
    render(<CartView />);
    await userEvent.click(screen.getByTestId("carrito-pestana-electronicos"));

    expect(await screen.findByTestId("carrito-vacio")).toHaveTextContent("No tienes electrónicos");
    expect(screen.getByTestId("carrito-catalogo")).toHaveAttribute("href", "/electronicos");
  });

  it("changes and removes electronics without touching the equipment, and keeps their class", async () => {
    addToCart("a", 1);
    addToCart("t1", 1, "electronics");
    render(<CartView />);
    await userEvent.click(screen.getByTestId("carrito-pestana-electronicos"));
    await screen.findByTestId("carrito-linea-t1");

    await userEvent.click(screen.getByTestId("carrito-mas-t1"));
    expect(readCart()).toEqual([{ id: "a", quantity: 1 }, { id: "t1", quantity: 2, kind: "electronics" }]);

    await userEvent.click(screen.getByTestId("carrito-quitar-t1"));
    expect(readCart()).toEqual([{ id: "a", quantity: 1 }]);
  });

  it("blocks a sold out or missing electronic, and an equipment id saved as electronic", async () => {
    addToCart("t1", 1, "electronics");
    addToCart("t2", 1, "electronics");
    addToCart("a", 1, "electronics");
    api.getProduct.mockImplementation(async (id: string) => {
      if (id === "t2") throw new ApiError("PRODUCTO_NO_ENCONTRADO", "No encontramos ese producto.");
      return id === "t1" ? electronic("t1", { available: false }) : product(id);
    });
    render(<CartView />);

    expect(await screen.findByTestId("carrito-aviso-t1")).toHaveTextContent("Agotado");
    expect(await screen.findByTestId("carrito-aviso-t2")).toHaveTextContent("Este producto ya no está disponible");
    expect(await screen.findByTestId("carrito-aviso-a")).toHaveTextContent("ya no está disponible");
    expect(screen.getByTestId("carrito-continuar")).toBeDisabled();
    expect(screen.getByTestId("carrito-bloqueado")).toHaveTextContent("productos marcados");
  });

  it("an electronic does not need installation minutes and continues to the pickup", async () => {
    addToCart("t1", 1, "electronics");
    render(<CartView />);
    await screen.findByTestId("carrito-linea-t1");

    expect(screen.queryByTestId("carrito-aviso-t1")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("carrito-continuar"));
    expect(push).toHaveBeenCalledWith("/comprar-electronicos/recogida");
  });
});
