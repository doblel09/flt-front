import type { Page } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

type Area = "Intercom" | "Electronics";
type ProductRow = { id: string; name: string; stock: number; isActive: boolean };

/** Lee los productos del panel por la API, con la sesión que ya tiene el navegador (por ejemplo, su existencia exacta). */
export class ProductsApiPage {
  constructor(private readonly page: Page) {}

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
