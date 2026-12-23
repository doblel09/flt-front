import type { Locator, Page } from "@playwright/test";

/** Componente ErrorMessage: se reutiliza en cada pantalla con su propio data-testid. */
export class ErrorMessageComponent {
  readonly root: Locator;

  constructor(page: Page, testId: string) {
    this.root = page.getByTestId(testId);
  }
}
