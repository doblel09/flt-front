import type { Locator, Page } from "@playwright/test";

/** Componente MensajeError: se reutiliza en cada pantalla con su propio data-testid. */
export class MensajeErrorComponent {
  readonly raiz: Locator;

  constructor(page: Page, testId: string) {
    this.raiz = page.getByTestId(testId);
  }
}
