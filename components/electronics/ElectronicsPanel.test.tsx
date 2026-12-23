import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductAdminDto, Role } from "@/lib/api/types";
import { CatalogPanel } from "@/components/catalog/CatalogPanel";
import { ProductsPanelView } from "@/components/catalog/ProductsPanelView";

const api = vi.hoisted(() => ({ getPanelProducts: vi.fn(), updateProduct: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<typeof import("@/lib/api/client")>()), ...api }));
const session = vi.hoisted(() => ({ role: "Salesperson" as Role }));
vi.mock("@/lib/auth/SessionProvider", () => ({ useSession: () => ({ status: "authenticated", user: { name: "X", role: session.role } }) }));
const search = vi.hoisted(() => ({ value: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search.value), useRouter: () => ({ replace: vi.fn() }) }));

const product = (id: string, change: Partial<ProductAdminDto> = {}): ProductAdminDto => ({
  id, area: "Electronics", name: `Producto ${id}`, model: "X", category: "Laptop", categoryName: "Laptops", brandId: null, brandName: null, price: 32000,
  stock: 1, installMinutes: 0, isActive: true, description: null, includes: null, propertyTypes: [], usage: "New", condition: null, photos: [], ...change,
});

beforeEach(() => {
  api.getPanelProducts.mockReset();
  api.updateProduct.mockReset();
  api.getPanelProducts.mockResolvedValue([]);
  session.role = "Salesperson";
  search.value = "";
});

describe("Catálogo del panel: electrónicos", () => {
  it("lists electronics with their state (Nuevo or Usado), stock, and no installation column", async () => {
    api.getPanelProducts.mockResolvedValue([product("a"), product("b", { usage: "Used", condition: "Un rayón", isActive: false })]);
    render(<ProductsPanelView area="Electronics" />);

    expect(await screen.findByTestId("catalogo-fila-a")).toHaveTextContent("RD$32,000");
    expect(screen.getByTestId("catalogo-condicion-a")).toHaveTextContent("Nuevo");
    expect(screen.getByTestId("catalogo-condicion-b")).toHaveTextContent("Usado");
    expect(screen.getByTestId("catalogo-estado-b")).toHaveTextContent("Inactivo");
    expect(screen.queryByText("Instalación")).not.toBeInTheDocument();
    expect(screen.getByTestId("catalogo-agregar")).toHaveAttribute("href", "/panel/catalogo/nuevo?area=electronicos");
    expect(api.getPanelProducts).toHaveBeenCalledWith("Electronics");
  });

  it("activating a used electronic sends its condition and area unchanged", async () => {
    const used = product("b", { usage: "Used", condition: "Un rayón", isActive: false });
    api.getPanelProducts.mockResolvedValue([used]);
    api.updateProduct.mockResolvedValue({ ...used, isActive: true });
    render(<ProductsPanelView area="Electronics" />);

    await userEvent.click(await screen.findByTestId("catalogo-alternar-b"));

    expect(api.updateProduct).toHaveBeenCalledWith("b", expect.objectContaining({ area: "Electronics", usage: "Used", condition: "Un rayón", isActive: true }));
    expect(await screen.findByTestId("catalogo-estado-b")).toHaveTextContent("Activo");
  });

  it("the salesperson sees only the Electrónicos tab; the technician, only Intercomunicación", async () => {
    const { unmount } = render(<CatalogPanel />);
    expect(await screen.findByTestId("catalogo-pestana-electronicos")).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByTestId("catalogo-pestana-intercomunicacion")).not.toBeInTheDocument();
    expect(api.getPanelProducts).toHaveBeenCalledWith("Electronics");
    unmount();

    session.role = "Technician";
    render(<CatalogPanel />);
    expect(await screen.findByTestId("catalogo-pestana-intercomunicacion")).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByTestId("catalogo-pestana-electronicos")).not.toBeInTheDocument();
    expect(api.getPanelProducts).toHaveBeenLastCalledWith("Intercom");
  });

  it("the administrator sees both tabs, starts in Intercomunicación and switches to Electrónicos", async () => {
    session.role = "Administrator";
    render(<CatalogPanel />);
    expect(await screen.findByTestId("catalogo-pestana-intercomunicacion")).toHaveAttribute("aria-selected", "true");

    await userEvent.click(screen.getByTestId("catalogo-pestana-electronicos"));

    expect(screen.getByTestId("catalogo-pestana-electronicos")).toHaveAttribute("aria-selected", "true");
    await vi.waitFor(() => expect(api.getPanelProducts).toHaveBeenLastCalledWith("Electronics"));
  });

  it("opens in the tab asked by the address", async () => {
    session.role = "Administrator";
    search.value = "area=electronicos";
    render(<CatalogPanel />);

    expect(await screen.findByTestId("catalogo-pestana-electronicos")).toHaveAttribute("aria-selected", "true");
  });
});
