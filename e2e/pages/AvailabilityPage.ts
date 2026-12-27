import { PanelMenuComponent } from "../components/PanelMenuComponent";
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Disponibilidad (/panel/disponibilidad): el calendario de 14 días y el editor de horas. */
export class AvailabilityPage {
  readonly title: Locator;
  readonly calendar: Locator;
  readonly days: Locator;
  readonly chosenDays: Locator;
  readonly rangeBox: Locator;
  readonly chosen: Locator;
  readonly clear: Locator;
  readonly modeHelp: Locator;
  readonly weekdays: Locator;
  readonly rangeStatus: Locator;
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
    this.chosenDays = page.locator('[data-testid^="disponibilidad-dia-"][aria-pressed="true"]');
    this.rangeBox = page.getByTestId("disponibilidad-casilla-rango");
    this.chosen = page.getByTestId("disponibilidad-elegidos");
    this.clear = page.getByTestId("disponibilidad-limpiar");
    this.modeHelp = page.getByTestId("disponibilidad-modo-ayuda");
    this.weekdays = page.getByTestId("disponibilidad-semanas");
    this.rangeStatus = page.getByTestId("disponibilidad-rango-estado");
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

  /** Deja la selección vacía («Limpiar»). */
  async clearSelection() {
    if (await this.clear.isEnabled()) await this.clear.click();
    await expect(this.chosen).toHaveText("Ningún día elegido");
  }

  /** Elige solo ese día (con «Rango» apagada): quita lo que hubiera elegido antes. */
  async chooseDay(index: number) {
    await this.chooseDays([index]);
  }

  /** Elige esos días, tocando cada cuadro, con «Rango» apagada (pueden ser salteados). */
  async chooseDays(indexes: number[]) {
    await this.rangeBox.uncheck();
    await this.clearSelection();
    for (const index of indexes) await this.day(index).click();
    await expect(this.chosen).toHaveText(indexes.length === 1 ? "1 día elegido" : `${indexes.length} días elegidos`);
  }

  /** Enciende «Rango» y toca el primer y el último día, con todos los días de la semana (o sin el domingo). */
  async chooseRange(fromIndex: number, toIndex: number, { sunday = true } = {}) {
    await this.rangeBox.check();
    const sundayButton = this.page.getByTestId("disponibilidad-semana-0");
    if ((await sundayButton.getAttribute("aria-pressed")) !== (sunday ? "true" : "false")) await sundayButton.click();
    await this.clearSelection();
    await this.day(fromIndex).click();
    await this.day(toIndex).click();
  }

  /** Deja cerrados los días elegidos; si ya tenían horas, confirma el reemplazo. */
  async closeChosenDays() {
    await this.markClosed.click();
    await this.apply.click();
    await expect(this.notice.or(this.confirmation)).toBeVisible();
    if (await this.confirmation.isVisible()) await this.replace.click();
    await expect(this.notice).toBeVisible();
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

  /**
   * Publica un solo bloque de horas en el día número `index` y devuelve su fecha («2026-12-23»). Si el día ya tenía horas
   * (otro cierre-* lo dejó abierto), confirma el reemplazo: la preparación no depende de cómo lo encontró.
   */
  async publishDay(index: number, from: string, to: string): Promise<string> {
    await this.open();
    await this.chooseDay(index);
    const date = await this.dateOfDay(index);
    await this.setSingleBlock(from, to);
    await this.apply.click();
    await expect(this.notice.or(this.confirmation)).toBeVisible();
    if (await this.confirmation.isVisible()) await this.replace.click();
    await expect(this.notice).toContainText("Horas guardadas");
    return date;
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
