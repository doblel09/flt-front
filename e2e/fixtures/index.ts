import { test as base } from "@playwright/test";
import { StatusPage } from "../pages/StatusPage";

export const test = base.extend<{ statusPage: StatusPage }>({
  statusPage: async ({ page }, use) => {
    await use(new StatusPage(page));
  },
});

export { expect } from "@playwright/test";
