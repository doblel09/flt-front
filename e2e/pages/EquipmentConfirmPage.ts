import type { Locator, Page } from "@playwright/test";
import { RepairConfirmPage } from "./RepairConfirmPage";

/** Revisa y envía de la compra de equipos (/comprar/confirmar, 021). Comparte con la reparación los campos, los términos y el botón. */
export class EquipmentConfirmPage extends RepairConfirmPage {
  readonly distance: Locator;
  readonly equipment: Locator;
  readonly shortages: Locator;
  readonly fix: Locator;
  readonly staleHour: Locator;
  readonly staleHourLink: Locator;
  readonly orderTotal: Locator;
  readonly viewOrder: Locator;
  readonly emptyCart: Locator;

  constructor(private readonly confirmPage: Page) {
    super(confirmPage);
    this.distance = confirmPage.getByTestId("confirmar-distancia");
    this.equipment = confirmPage.getByTestId("confirmar-equipos");
    this.shortages = confirmPage.locator("[data-testid^='confirmar-existencia-']");
    this.fix = confirmPage.getByTestId("confirmar-corregir");
    this.staleHour = confirmPage.getByTestId("confirmar-hora-vencida");
    this.staleHourLink = confirmPage.getByTestId("confirmar-hora-vencida-enlace");
    this.orderTotal = confirmPage.getByTestId("confirmar-listo-total");
    this.viewOrder = confirmPage.getByTestId("confirmar-ver-orden");
    this.emptyCart = confirmPage.getByTestId("confirmar-carrito-vacio");
  }

  /** Abre el último paso directamente: el borrador de la pestaña se conserva. */
  async open() {
    await this.confirmPage.goto("/comprar/confirmar");
  }

  line(name: string): Locator {
    return this.confirmPage.locator("[data-testid^='confirmar-linea-']").filter({ hasText: name });
  }

  shortage(name: string): Locator {
    return this.shortages.filter({ hasText: name });
  }
}
