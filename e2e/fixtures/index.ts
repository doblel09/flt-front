import { test as base } from "@playwright/test";
import { ChatbotApiPage, ChatbotDraftsApiPage } from "../pages/ChatbotApiPage";
import { CompleteDraftPage } from "../pages/CompleteDraftPage";
import { DraftsSection } from "../pages/DraftsSection";
import { ChatbotKeySection } from "../pages/ChatbotKeySection";
import { AgendaPage } from "../pages/AgendaPage";
import { AppointmentPage } from "../pages/AppointmentPage";
import { EquipmentCartPage } from "../pages/EquipmentCartPage";
import { EquipmentConfirmPage } from "../pages/EquipmentConfirmPage";
import { RepairConfirmPage } from "../pages/RepairConfirmPage";
import { RepairEquipmentPage } from "../pages/RepairEquipmentPage";
import { AvailabilityPage } from "../pages/AvailabilityPage";
import { VisitLocationPage } from "../pages/VisitLocationPage";
import { CatalogPage } from "../pages/CatalogPage";
import { CatalogPanelPage } from "../pages/CatalogPanelPage";
import { ElectronicsShopPage } from "../pages/ElectronicsShopPage";
import { CustomerDataErasurePage } from "../pages/CustomerDataErasurePage";
import { EnrollmentPage } from "../pages/EnrollmentPage";
import { FailedEmailsPage } from "../pages/FailedEmailsPage";
import { InvoicesPage } from "../pages/InvoicesPage";
import { LoginPage } from "../pages/LoginPage";
import { MailboxPage } from "../pages/MailboxPage";
import { MobileReviewPage } from "../pages/MobileReviewPage";
import { OrdersApiPage } from "../pages/OrdersApiPage";
import { NoticeReceiverApiPage } from "../pages/NoticeReceiverApiPage";
import { OrderNoticeCardPage } from "../pages/OrderNoticeCardPage";
import { OrdersPanelPage } from "../pages/OrdersPanelPage";
import { OrderTrackingPage } from "../pages/OrderTrackingPage";
import { BusinessApiPage } from "../pages/BusinessApiPage";
import { ProductsApiPage } from "../pages/ProductsApiPage";
import { PickupApiPage } from "../pages/PickupApiPage";
import { PickupPointsPage } from "../pages/PickupPointsPage";
import { PanelPage } from "../pages/PanelPage";
import { PublicSitePage } from "../pages/PublicSitePage";
import { RecoverPage } from "../pages/RecoverPage";
import { SecondStepPage } from "../pages/SecondStepPage";
import { SetPasswordPage } from "../pages/SetPasswordPage";
import { SettingsPage } from "../pages/SettingsPage";
import { StoreCheckoutPage } from "../pages/StoreCheckoutPage";
import { StoreSetupApiPage } from "../pages/StoreSetupApiPage";
import { StatusPage } from "../pages/StatusPage";
import { SecurityHeadersPage } from "../pages/SecurityHeadersPage";
import { VisitorLimitsPage } from "../pages/VisitorLimitsPage";
import { TotpCodes, credentialsOf } from "../support/users";
import type { Credentials, RoleKey } from "../support/users";

type Fixtures = {
  statusPage: StatusPage;
  securityHeaders: SecurityHeadersPage;
  visitorLimits: VisitorLimitsPage;
  catalog: CatalogPage;
  catalogPanel: CatalogPanelPage;
  electronicsShop: ElectronicsShopPage;
  site: PublicSitePage;
  mobileReview: MobileReviewPage;
  businessApi: BusinessApiPage;
  loginPage: LoginPage;
  secondStepPage: SecondStepPage;
  enrollmentPage: EnrollmentPage;
  panelPage: PanelPage;
  failedEmailsPage: FailedEmailsPage;
  recoverPage: RecoverPage;
  setPasswordPage: SetPasswordPage;
  settingsPage: SettingsPage;
  availabilityPage: AvailabilityPage;
  agendaPage: AgendaPage;
  visitLocationPage: VisitLocationPage;
  appointmentPage: AppointmentPage;
  orderTrackingPage: OrderTrackingPage;
  ordersPanelPage: OrdersPanelPage;
  noticeCard: OrderNoticeCardPage;
  noticeReceiver: NoticeReceiverApiPage;
  invoicesPage: InvoicesPage;
  customerDataErasurePage: CustomerDataErasurePage;
  ordersApi: OrdersApiPage;
  chatbotKeys: ChatbotKeySection;
  chatbotApi: ChatbotApiPage;
  chatbotDrafts: ChatbotDraftsApiPage;
  completeDraft: CompleteDraftPage;
  draftsSection: DraftsSection;
  productsApi: ProductsApiPage;
  pickupPoints: PickupPointsPage;
  pickupApi: PickupApiPage;
  repairEquipmentPage: RepairEquipmentPage;
  repairConfirmPage: RepairConfirmPage;
  equipmentCartPage: EquipmentCartPage;
  equipmentConfirmPage: EquipmentConfirmPage;
  storeCheckout: StoreCheckoutPage;
  storeSetup: StoreSetupApiPage;
  /** El buzón de pruebas, ya vacío. */
  mailbox: MailboxPage;
  codes: TotpCodes;
  credentials: (role: RoleKey) => Credentials;
  /** Inicio de sesión completo por las pantallas: contraseña y código. Termina dentro del panel. */
  signInAs: (role: RoleKey) => Promise<void>;
};

export const test = base.extend<Fixtures>({
  statusPage: async ({ page }, use) => use(new StatusPage(page)),
  securityHeaders: async ({ page }, use) => use(new SecurityHeadersPage(page)),
  visitorLimits: async ({ page }, use) => use(new VisitorLimitsPage(page)),
  catalog: async ({ page }, use) => use(new CatalogPage(page)),
  catalogPanel: async ({ page }, use) => use(new CatalogPanelPage(page)),
  electronicsShop: async ({ page }, use) => use(new ElectronicsShopPage(page)),
  site: async ({ page }, use) => use(new PublicSitePage(page)),
  mobileReview: async ({ page }, use) => use(new MobileReviewPage(page)),
  businessApi: async ({ page }, use) => use(new BusinessApiPage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  secondStepPage: async ({ page }, use) => use(new SecondStepPage(page)),
  enrollmentPage: async ({ page }, use) => use(new EnrollmentPage(page)),
  panelPage: async ({ page }, use) => use(new PanelPage(page)),
  failedEmailsPage: async ({ page }, use) => use(new FailedEmailsPage(page)),
  recoverPage: async ({ page }, use) => use(new RecoverPage(page)),
  setPasswordPage: async ({ page }, use) => use(new SetPasswordPage(page)),
  settingsPage: async ({ page }, use) => use(new SettingsPage(page)),
  availabilityPage: async ({ page }, use) => use(new AvailabilityPage(page)),
  agendaPage: async ({ page }, use) => use(new AgendaPage(page)),
  visitLocationPage: async ({ page }, use) => use(new VisitLocationPage(page)),
  appointmentPage: async ({ page }, use) => use(new AppointmentPage(page)),
  orderTrackingPage: async ({ page }, use) => use(new OrderTrackingPage(page)),
  ordersPanelPage: async ({ page }, use) => use(new OrdersPanelPage(page)),
  noticeCard: async ({ page }, use) => use(new OrderNoticeCardPage(page)),
  noticeReceiver: async ({ playwright }, use) => {
    const request = await playwright.request.newContext();
    await use(new NoticeReceiverApiPage(request));
    await request.dispose();
  },
  invoicesPage: async ({ page }, use) => use(new InvoicesPage(page)),
  customerDataErasurePage: async ({ page }, use) => use(new CustomerDataErasurePage(page)),
  productsApi: async ({ page }, use) => use(new ProductsApiPage(page)),
  pickupPoints: async ({ page }, use) => use(new PickupPointsPage(page)),
  pickupApi: async ({ page }, use) => use(new PickupApiPage(page)),
  ordersApi: async ({ playwright }, use) => {
    const request = await playwright.request.newContext();
    await use(new OrdersApiPage(request));
    await request.dispose();
  },
  chatbotKeys: async ({ page }, use) => use(new ChatbotKeySection(page)),
  chatbotApi: async ({ playwright }, use) => {
    const request = await playwright.request.newContext();
    await use(new ChatbotApiPage(request));
    await request.dispose();
  },
  chatbotDrafts: async ({ playwright }, use) => {
    const request = await playwright.request.newContext();
    await use(new ChatbotDraftsApiPage(request));
    await request.dispose();
  },
  completeDraft: async ({ page }, use) => use(new CompleteDraftPage(page)),
  draftsSection: async ({ page }, use) => use(new DraftsSection(page)),
  repairEquipmentPage: async ({ page }, use) => use(new RepairEquipmentPage(page)),
  repairConfirmPage: async ({ page }, use) => use(new RepairConfirmPage(page)),
  equipmentCartPage: async ({ page }, use) => use(new EquipmentCartPage(page)),
  equipmentConfirmPage: async ({ page }, use) => use(new EquipmentConfirmPage(page)),
  storeCheckout: async ({ page }, use) => use(new StoreCheckoutPage(page)),
  storeSetup: async ({ page }, use) => use(new StoreSetupApiPage(page)),
  mailbox: async ({}, use) => {
    const mailbox = await MailboxPage.open();
    await mailbox.clear();
    await use(mailbox);
    await mailbox.dispose();
  },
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
