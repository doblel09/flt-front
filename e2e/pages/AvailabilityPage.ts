import { PanelMenuComponent } from "../components/PanelMenuComponent";
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Disponibilidad (/panel/disponibilidad): el calendario de 14 días y el editor de horas. */
export class AvailabilityPage {
  readonly title: Locator;
  readonly calendar: Locator;
  readonly days: Locator;
  readonly rangeMode: Locator;
  readonly dayMode: Locator;
  readonly from: Locator;
  readonly to: Locator;
  readonly addHours: Locator;
  readonly markClosed: Locator;
  readonly apply: Locator;
  readonly notice: Locator;
  readonly error: Locator;
  readonly confirmation: Locator;
  readonly replace: Locator;
  readonly cancelReplace: Locator;
  readonly menuEntry: Locator;
  readonly loading: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("disponibilidad-titulo");
    this.calendar = page.getByTestId("disponibilidad-calendario");
    this.days = page.locator('[data-testid^="disponibilidad-dia-"]');
    this.rangeMode = page.getByTestId("disponibilidad-modo-rango");
    this.dayMode = page.getByTestId("disponibilidad-modo-dia");
    this.from = page.getByTestId("disponibilidad-del");
    this.to = page.getByTestId("disponibilidad-al");
    this.addHours = page.getByTestId("disponibilidad-agregar");
    this.markClosed = page.getByTestId("disponibilidad-cerrado");
    this.apply = page.getByTestId("disponibilidad-aplicar");
    this.notice = page.getByTestId("disponibilidad-aviso");
    this.error = page.getByTestId("disponibilidad-error");
    this.confirmation = page.getByTestId("disponibilidad-confirmacion");
    this.replace = page.getByTestId("disponibilidad-reemplazar");
    this.cancelReplace = page.getByTestId("disponibilidad-cancelar-reemplazo");
    this.menuEntry = page.getByTestId("panel-menu-disponibilidad");
    this.loading = page.getByTestId("disponibilidad-cargando");
  }

  /** Elige el área (solo la ve quien tiene las dos). */
  areaButton(area: "intercom" | "electronics"): Locator {
    return this.page.getByTestId(`disponibilidad-area-${area}`);
  }

  /** Electrónicos: el botón del punto de recogida con ese nombre. */
  pointButton(name: string): Locator {
    return this.page.locator('[data-testid^="disponibilidad-punto-"]', { hasText: name });
  }

  get noPoints(): Locator {
    return this.page.getByTestId("disponibilidad-sin-puntos");
  }

  /** En celular abre el menú de áreas; con la barra lateral no hace nada. */
  async openMenu() {
    await new PanelMenuComponent(this.page).open();
  }

  async choosePoint(name: string) {
    await this.pointButton(name).click();
    await expect(this.pointButton(name)).toHaveAttribute("aria-pressed", "true");
    await this.expectLoaded();
  }

  /** La fecha («2026-12-23») del día número `index` del calendario. */
  async dateOfDay(index: number): Promise<string> {
    const id = await this.day(index).getAttribute("data-testid");
    return id!.replace("disponibilidad-dia-", "");
  }

  async open() {
    await this.page.goto("/panel/disponibilidad");
    await this.expectLoaded();
  }

  async expectLoaded() {
    await expect(this.calendar).toBeVisible();
    await expect(this.loading).toHaveCount(0);
    await expect(this.days).toHaveCount(14);
  }

  /** El día número `index` del calendario (0 = hoy). */
  day(index: number): Locator {
    return this.days.nth(index);
  }

  async chooseDay(index: number) {
    await this.day(index).click();
    await this.dayMode.waitFor();
  }

  /** Cambia a «Un rango de días» y elige desde qué día hasta qué día, con todos los días de la semana. */
  async chooseRange(fromIndex: number, toIndex: number, { sunday = true } = {}) {
    await this.rangeMode.click();
    await this.from.selectOption({ index: fromIndex });
    await this.to.selectOption({ index: toIndex });
    const sundayButton = this.page.getByTestId("disponibilidad-semana-0");
    if (sunday && (await sundayButton.getAttribute("aria-pressed")) !== "true") await sundayButton.click();
  }

  block(index: number): { from: Locator; to: Locator } {
    return { from: this.page.getByTestId(`disponibilidad-desde-${index}`), to: this.page.getByTestId(`disponibilidad-hasta-${index}`) };
  }

  /** Deja el editor con ese único bloque. */
  async setSingleBlock(from: string, to: string) {
    if ((await this.page.getByTestId("disponibilidad-bloque-0").count()) === 0) await this.addHours.click();
    await this.block(0).from.fill(from);
    await this.block(0).to.fill(to);
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
