import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ProductSummaryDto } from "@/lib/api/types";
import { CatalogView } from "./CatalogView";

const api = vi.hoisted(() => ({ getProducts: vi.fn(), getPublicBrands: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const product = (id: string, change: Partial<ProductSummaryDto> = {}): ProductSummaryDto => ({
  id, name: `Equipo ${id}`, model: "M-1", category: "VideoIntercom", categoryName: "Videoporteros", brandId: "b1", brandName: "Kocom", price: 6500,
  installationIncluded: true, available: true, propertyTypes: ["House"], imageUrl: null, ...change,
});

beforeEach(() => {
  api.getProducts.mockReset();
  api.getPublicBrands.mockReset();
  api.getPublicBrands.mockResolvedValue([{ id: "b1", name: "Kocom" }, { id: "b2", name: "Golmar" }]);
});

describe("CatalogView", () => {
  it("shows loading, then one card per product with price and installation", async () => {
    api.getProducts.mockResolvedValue([product("a"), product("b", { price: 1200.5, available: false })]);
    render(<CatalogView />);
    expect(screen.getByTestId("equipos-cargando")).toBeInTheDocument();

    expect(await screen.findByTestId("equipos-tarjeta-a")).toHaveTextContent("Equipo a");
    expect(screen.getByTestId("equipos-precio-a")).toHaveTextContent("RD$6,500");
    expect(screen.getByTestId("equipos-precio-b")).toHaveTextContent("RD$1,200.5");
    expect(screen.getByTestId("equipos-instalacion-a")).toHaveTextContent("Incluye instalación");
    expect(screen.getByText("Todos incluyen instalación.")).toBeInTheDocument();
    expect(screen.queryByText(/distancia/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("equipos-enlace-a")).toHaveAttribute("href", "/equipos/a");
    expect(screen.queryByTestId("equipos-agotado-a")).not.toBeInTheDocument();
    expect(screen.getByTestId("equipos-agotado-b")).toHaveTextContent("Agotado");
    expect(screen.queryByTestId("equipos-cargando")).not.toBeInTheDocument();
  });

  it("asks the API with the chosen category, brand, property type and price range", async () => {
    api.getProducts.mockResolvedValue([product("a")]);
    render(<CatalogView />);
    await screen.findByTestId("equipos-tarjeta-a");
    expect(api.getProducts).toHaveBeenLastCalledWith({});

    await userEvent.click(screen.getByTestId("equipos-categoria-AudioIntercom"));
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith({ category: "AudioIntercom" }));
    await userEvent.click(await screen.findByTestId("equipos-marca-b2"));
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith({ category: "AudioIntercom", brandId: "b2" }));
    await userEvent.click(screen.getByTestId("equipos-inmueble-Apartment"));
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith({ category: "AudioIntercom", brandId: "b2", propertyType: "Apartment" }));
    await userEvent.type(screen.getByTestId("equipos-precio-min"), "1000");
    await userEvent.type(screen.getByTestId("equipos-precio-max"), "9000");
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith({ category: "AudioIntercom", brandId: "b2", propertyType: "Apartment", minPrice: 1000, maxPrice: 9000 }));
    await userEvent.type(screen.getByTestId("equipos-buscar"), "casa");
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith(expect.objectContaining({ q: "casa" })));

    await userEvent.click(screen.getByTestId("equipos-categoria-todas"));
    await vi.waitFor(() => expect(api.getProducts).toHaveBeenLastCalledWith(expect.not.objectContaining({ category: expect.anything() })));
  });

  it("shows the empty state when no product matches", async () => {
    api.getProducts.mockResolvedValue([]);
    render(<CatalogView />);
    expect(await screen.findByTestId("equipos-vacio")).toHaveTextContent("No hay equipos");
    expect(screen.queryByTestId("equipos-lista")).not.toBeInTheDocument();
  });

  it("shows the error with the message of the API and retries", async () => {
    api.getProducts.mockRejectedValueOnce(new ApiError("ERROR", "No pudimos cargar los equipos.")).mockResolvedValueOnce([product("a")]);
    render(<CatalogView />);
    expect(await screen.findByTestId("equipos-error")).toHaveTextContent("No pudimos cargar los equipos.");

    await userEvent.click(screen.getByTestId("equipos-reintentar"));
    expect(await screen.findByTestId("equipos-tarjeta-a")).toBeInTheDocument();
  });

  it("still lists the products if the brands fail to load", async () => {
    api.getPublicBrands.mockRejectedValue(new Error("x"));
    api.getProducts.mockResolvedValue([product("a")]);
    render(<CatalogView />);
    expect(await screen.findByTestId("equipos-tarjeta-a")).toBeInTheDocument();
  });
});
