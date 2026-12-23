import { expect, test } from "../fixtures";

test.describe("Estado del servicio (BAS-03)", () => {
  test("muestra que el servicio está disponible con la hora de Santo Domingo", async ({ statusPage }) => {
    await statusPage.open();

    await expect(statusPage.title).toHaveText("Estado del servicio");
    await expect(statusPage.available).toHaveText("El servicio está disponible");
    await expect(statusPage.time).toHaveText(/^\d{2}:\d{2}$/);
    expect(await statusPage.overflowsHorizontally()).toBe(false);
  });

  test("si la base está apagada muestra el mensaje en español y permite reintentar", async ({ statusPage }) => {
    await statusPage.simulateDatabaseDown();
    await statusPage.open();

    await expect(statusPage.error.root).toContainText("El servicio no está disponible por ahora");

    await statusPage.retry.click();
    await expect(statusPage.available).toBeVisible();
  });
});
