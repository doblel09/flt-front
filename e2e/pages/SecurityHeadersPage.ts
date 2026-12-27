import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

/** Lo que dice la consola del navegador cuando la política de contenido bloquea algo. */
const VIOLATION = /Content Security Policy|Refused to|\[csp-violation\]/i;

/**
 * Cabeceras de seguridad de la web y política de contenido (028.9, END-05 y END-06): abre páginas, comprueba las cabeceras de la
 * respuesta y vigila la consola del navegador. Una violación de la política se ve de dos maneras (el aviso «Refused to…» del navegador
 * y el evento `securitypolicyviolation`); las dos llegan a la consola y aquí se juntan.
 */
export class SecurityHeadersPage {
  private readonly violations: string[] = [];
  readonly leafletTiles: Locator;
  readonly orderPhotos: Locator;

  constructor(private readonly page: Page) {
    this.leafletTiles = page.locator(".leaflet-tile");
    this.orderPhotos = page.getByTestId("detalle-fotos").locator("img");
  }

  /** Empieza a vigilar. Se llama antes de abrir la primera página. */
  async watch() {
    this.page.on("console", (message) => {
      if (VIOLATION.test(message.text())) this.violations.push(message.text());
    });
    await this.page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        console.warn(`[csp-violation] ${event.violatedDirective} ${event.blockedURI}`);
      });
    });
  }

  /** Abre una página y comprueba las cabeceras de su respuesta (la del documento, no la de los archivos que carga). */
  async open(path: string, status = 200) {
    const response = await this.page.goto(path);
    expect(response, `sin respuesta de ${path}`).not.toBeNull();
    expect(response!.status(), `estado de ${path}`).toBe(status);
    const headers = response!.headers();
    const policy = headers["content-security-policy"];
    expect(policy, `falta Content-Security-Policy en ${path}`).toBeTruthy();
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain(API_URL);
    expect(policy).toContain("https://tile.openstreetmap.org");
    expect(policy).not.toContain("'unsafe-eval'");
    expect(headers["x-frame-options"], `X-Frame-Options en ${path}`).toBe("DENY");
    expect(headers["x-content-type-options"], `X-Content-Type-Options en ${path}`).toBe("nosniff");
    expect(headers["referrer-policy"], `Referrer-Policy en ${path}`).toBe("strict-origin-when-cross-origin");
  }

  /** Espera a que cada tesela del mapa termine de cargarse o de fallar (sin internet fallan, pero no por la política). */
  async expectTilesSettled() {
    await expect(this.leafletTiles.first()).toBeAttached();
    await expect.poll(() => this.leafletTiles.evaluateAll((tiles) => tiles.every((tile) => (tile as HTMLImageElement).complete))).toBe(true);
  }

  /** La primera foto de la orden se descargó del almacenamiento y se pudo decodificar. */
  async expectOrderPhotoLoaded() {
    await expect(this.orderPhotos.first()).toBeVisible();
    const loaded = await this.orderPhotos.first().evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      return img.naturalWidth > 0;
    });
    expect(loaded).toBe(true);
  }

  expectNoViolations() {
    expect(this.violations, "la política de contenido bloqueó algo").toEqual([]);
  }
}
