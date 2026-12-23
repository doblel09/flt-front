import { test as base } from "@playwright/test";
import { EnrollmentPage } from "../pages/EnrollmentPage";
import { FailedEmailsPage } from "../pages/FailedEmailsPage";
import { LoginPage } from "../pages/LoginPage";
import { PanelPage } from "../pages/PanelPage";
import { SecondStepPage } from "../pages/SecondStepPage";
import { StatusPage } from "../pages/StatusPage";
import { TotpCodes, credentialsOf } from "../support/users";
import type { Credentials, RoleKey } from "../support/users";

type Fixtures = {
  statusPage: StatusPage;
  loginPage: LoginPage;
  secondStepPage: SecondStepPage;
  enrollmentPage: EnrollmentPage;
  panelPage: PanelPage;
  failedEmailsPage: FailedEmailsPage;
  codes: TotpCodes;
  credentials: (role: RoleKey) => Credentials;
  /** Inicio de sesión completo por las pantallas: contraseña y código. Termina dentro del panel. */
  signInAs: (role: RoleKey) => Promise<void>;
};

export const test = base.extend<Fixtures>({
  statusPage: async ({ page }, use) => use(new StatusPage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  secondStepPage: async ({ page }, use) => use(new SecondStepPage(page)),
  enrollmentPage: async ({ page }, use) => use(new EnrollmentPage(page)),
  panelPage: async ({ page }, use) => use(new PanelPage(page)),
  failedEmailsPage: async ({ page }, use) => use(new FailedEmailsPage(page)),
  codes: async ({}, use) => use(new TotpCodes()),
  credentials: async ({}, use) => use(credentialsOf),
  signInAs: async ({ loginPage, secondStepPage, panelPage, codes }, use) =>
    use(async (role) => {
      await loginPage.open();
      await loginPage.signIn(credentialsOf(role));
      await secondStepPage.enterCode(codes.next(role));
      await panelPage.expectOpen();
    }),
});

export { expect } from "@playwright/test";
