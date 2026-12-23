import type { Page } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

type Area = "Intercom" | "Electronics";
type ProductRow = { id: string; name: string; stock: number; isActive: boolean };

/**
 * Productos del panel por la API, con la sesión que ya tiene el navegador. La pestaña de electrónicos del panel se construye
 * en 023: hasta entonces los productos de esa área se crean y se leen aquí, igual que lo hará la pantalla.
 */
export class ProductsApiPage {
  constructor(private readonly page: Page) {}

  async createElectronics(name: string, price: number, stock: number): Promise<string> {
    const response = await this.page.request.post(`${API_URL}/v1/panel/products`, {
      data: { area: "Electronics", name, model: null, category: null, brandId: null, price, stock, installMinutes: 0, isActive: true, description: null, includes: null, propertyTypes: [], usage: "New", condition: null, photoIds: [] },
    });
    if (!response.ok()) throw new Error(`No se pudo crear el producto ${name}: ${response.status()} ${await response.text()}`);
    return ((await response.json()) as { id: string }).id;
  }

  async list(area: Area): Promise<ProductRow[]> {
    const response = await this.page.request.get(`${API_URL}/v1/panel/products?area=${area}`);
    if (!response.ok()) throw new Error(`No se pudo leer el catálogo de ${area}: ${response.status()}`);
    return (await response.json()) as ProductRow[];
  }

  async idOf(area: Area, name: string): Promise<string> {
    const product = (await this.list(area)).find((p) => p.name === name);
    if (!product) throw new Error(`El producto ${name} no está en ${area}.`);
    return product.id;
  }

  async stockOf(area: Area, id: string): Promise<number> {
    const product = (await this.list(area)).find((p) => p.id === id);
    if (!product) throw new Error(`El producto ${id} no está en ${area}.`);
    return product.stock;
  }
}
