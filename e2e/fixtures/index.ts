import { test as base } from "@playwright/test";
import { EstadoPage } from "../pages/EstadoPage";

export const test = base.extend<{ estadoPage: EstadoPage }>({
  estadoPage: async ({ page }, use) => {
    await use(new EstadoPage(page));
  },
});

export { expect } from "@playwright/test";
