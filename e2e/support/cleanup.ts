import { request } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { TotpCodes, credentialsOf } from "./users";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

/** Tope de cada paso de una limpieza: una limpieza de mejor esfuerzo nunca debe colgarse esperando a la API o al navegador. */
const STEP_MS = 15_000;

/**
 * Corre un paso de limpieza con tope de tiempo. Un error o el tope no detienen los demás pasos, pero no se esconden:
 * quedan en la salida de la prueba para quien revise la corrida.
 */
export async function attempt(label: string, step: () => Promise<unknown>, ms = STEP_MS): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      step(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`tiempo agotado (${ms} ms)`)), ms);
      }),
    ]);
  } catch (error) {
    console.warn(`[limpieza] ${label}: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Una respuesta que no es 2xx también es un fallo del paso (para que `attempt` lo registre). */
export async function expectOk(response: { ok(): boolean; status(): number; url(): string }): Promise<void> {
  if (!response.ok()) throw new Error(`${response.status()} en ${new URL(response.url()).pathname}`);
}

/**
 * Corre una limpieza como administrador sin abrir el navegador: inicia sesión por la API (contraseña y siguiente código del segundo
 * paso, igual que cualquier otro inicio de sesión del E2E) y entrega el contexto autenticado. Cada petición tiene su tope
 * (`STEP_MS`), y soltar el contexto no puede colgar la limpieza.
 */
export async function withAdminApi(steps: (api: APIRequestContext) => Promise<void>): Promise<void> {
  const api = await request.newContext({ baseURL: API_URL, timeout: STEP_MS });
  try {
    let signedIn = false;
    await attempt("inicio de sesión del administrador", async () => {
      const { email, password } = credentialsOf("administrator");
      await expectOk(await api.post("/v1/auth/login", { data: { email, password } }));
      await expectOk(await api.post("/v1/auth/second-step", { data: { code: new TotpCodes().next("administrator") } }));
      signedIn = true;
    });
    if (signedIn) await steps(api);
  } finally {
    await attempt("cerrar el contexto de la limpieza", () => api.dispose(), 5_000);
  }
}

type OrderRow = { id: string; number: string; customer: string; type: string };

/** Rechaza (reparación e instalación) o cancela (recogida) las órdenes que cumplan `matches`: eso libera horas y devuelve la existencia. */
export async function closeOrders(api: APIRequestContext, matches: (order: OrderRow) => boolean, reason: string): Promise<void> {
  const response = await api.get("/v1/panel/orders");
  await expectOk(response);
  const mine = ((await response.json()) as OrderRow[]).filter(matches);
  for (const order of mine)
    await attempt(`cerrar la orden ${order.number}`, async () =>
      expectOk(await api.post(`/v1/panel/orders/${order.id}/${order.type === "Store" ? "cancel" : "appointment/reject"}`, { data: { reason } })),
    );
}

/** Deja la lista sin claves del chatbot activas (el máximo de 2 activas no debe estorbar a otras pruebas). */
export async function revokeActiveApiKeys(api: APIRequestContext): Promise<void> {
  const response = await api.get("/v1/panel/api-keys");
  await expectOk(response);
  const active = ((await response.json()) as { id: string; isActive: boolean }[]).filter((k) => k.isActive);
  for (const key of active) await attempt("anular una clave del chatbot", async () => expectOk(await api.delete(`/v1/panel/api-keys/${key.id}`)));
}

/** Cierra (sin horas) el día número `index` (0 = hoy) de la intercomunicación. Cerrar un día ya cerrado no cambia nada. */
export async function closeIntercomDay(api: APIRequestContext, index: number): Promise<void> {
  const calendar = await api.get("/v1/panel/availability/intercom");
  await expectOk(calendar);
  const { days } = (await calendar.json()) as { days: { date: string }[] };
  await expectOk(await api.put("/v1/panel/availability/intercom", { data: { date: days[index].date, blocks: [] } }));
}

/** Deja un producto inactivo (edita con el mismo contenido y `isActive: false`, como lo hace la pantalla del catálogo). */
export async function deactivateProduct(api: APIRequestContext, id: string): Promise<void> {
  const response = await api.get(`/v1/panel/products/${id}`);
  await expectOk(response);
  const p = (await response.json()) as {
    area: string; name: string; model: string | null; category: string | null; brandId: string | null; brandName: string | null; price: number;
    stock: number; installMinutes: number; isActive: boolean; description: string | null; includes: string | null; propertyTypes: string[];
    usage: string | null; condition: string | null; photos: { id: string }[];
  };
  if (!p.isActive) return;
  await expectOk(
    await api.put(`/v1/panel/products/${id}`, {
      data: {
        area: p.area, name: p.name, model: p.model, category: p.category, brandId: p.brandId, brandName: p.brandId ? null : p.brandName, price: p.price,
        stock: p.stock, installMinutes: p.installMinutes, isActive: false, description: p.description, includes: p.includes,
        propertyTypes: p.propertyTypes, usage: p.usage, condition: p.condition, photoIds: p.photos.map((x) => x.id),
      },
    }),
  );
}
