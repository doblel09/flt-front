import type { Locator, Page } from "@playwright/test";

/** El visor de fotos ampliadas del detalle (EQU-09). Se usa con el prefijo `equipo` o `electronico`. */
export class PhotoViewerComponent {
  readonly open: Locator;
  readonly dialog: Locator;
  readonly image: Locator;
  readonly counter: Locator;
  readonly close: Locator;
  readonly zoomIn: Locator;
  readonly zoomOut: Locator;
  readonly previous: Locator;
  readonly next: Locator;
  readonly hint: Locator;
  private readonly canvas: Locator;

  constructor(private readonly page: Page, prefix: "equipo" | "electronico") {
    const byId = (id: string) => page.getByTestId(`${prefix}-${id}`).filter({ visible: true });
    this.open = byId("ampliar");
    this.dialog = byId("ampliada");
    this.image = byId("ampliada-imagen");
    this.counter = byId("ampliada-contador");
    this.close = byId("ampliada-cerrar");
    this.zoomIn = byId("ampliada-acercar");
    this.zoomOut = byId("ampliada-alejar");
    this.previous = byId("ampliada-anterior");
    this.next = byId("ampliada-siguiente");
    this.hint = byId("ampliada-aviso");
    this.canvas = byId("ampliada-lienzo");
  }

  /** La escala actual (1 = sin zoom). */
  async scale(): Promise<number> {
    return Number(await this.canvas.getAttribute("data-scale"));
  }

  /** Espera a que la imagen ampliada se haya descargado de verdad. */
  async imageLoaded(): Promise<boolean> {
    await this.image.waitFor();
    return this.image.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      return img.naturalWidth > 0;
    });
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
