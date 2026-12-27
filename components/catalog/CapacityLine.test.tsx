import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductDetailDto, ProductSummaryDto } from "@/lib/api/types";
import { ProductCard } from "./ProductCard";
import { ProductDetailView } from "./ProductDetailView";

const api = vi.hoisted(() => ({ getProduct: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));

const summary = (change: Partial<ProductSummaryDto> = {}): ProductSummaryDto => ({
  id: "p1", name: "Central", model: "C-1", category: "AudioIntercom", categoryName: "Intercoms de audio", brandId: "b1", brandName: "Kocom", price: 6500,
  installationIncluded: true, available: true, propertyTypes: ["Building"], imageUrl: null, ...change,
});
const detail = (change: Partial<ProductDetailDto> = {}): ProductDetailDto => ({
  id: "p1", name: "Central", model: "C-1", category: "AudioIntercom", categoryName: "Intercoms de audio", brandId: "b1", brandName: "Kocom", price: 6500,
  installationIncluded: true, installMinutes: 90, available: true, propertyTypes: ["Building"], description: "Varios apartamentos.", includes: null, warranty: null, images: [], ...change,
});

beforeEach(() => api.getProduct.mockReset());

describe("capacidad en el catálogo y la ficha (CAP-03)", () => {
  it("the card shows «Capacidad: hasta N apartamentos» only when the product has it", () => {
    const { unmount } = render(<ul><ProductCard product={summary({ apartmentCapacity: 60 })} prefix="equipos" /></ul>);
    expect(screen.getByTestId("equipos-capacidad-p1")).toHaveTextContent("Capacidad: hasta 60 apartamentos");
    unmount();

    render(<ul><ProductCard product={summary()} prefix="equipos" /></ul>);
    expect(screen.queryByTestId("equipos-capacidad-p1")).not.toBeInTheDocument();
  });

  it("the card hides the line when the capacity is null", () => {
    render(<ul><ProductCard product={summary({ apartmentCapacity: null })} prefix="equipos" /></ul>);
    expect(screen.queryByTestId("equipos-capacidad-p1")).not.toBeInTheDocument();
  });

  it("the product page shows the line only when the product has it", async () => {
    api.getProduct.mockResolvedValue(detail({ apartmentCapacity: 60 }));
    const { unmount } = render(<ProductDetailView id="p1" />);
    expect(await screen.findByTestId("equipo-capacidad")).toHaveTextContent("Capacidad: hasta 60 apartamentos");
    unmount();

    api.getProduct.mockResolvedValue(detail());
    render(<ProductDetailView id="p1" />);
    await screen.findByTestId("equipo-nombre");
    expect(screen.queryByTestId("equipo-capacidad")).not.toBeInTheDocument();
  });
});
