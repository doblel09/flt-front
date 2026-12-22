import { expect, test } from "../fixtures";

test.describe("Estado del servicio (BAS-03)", () => {
  test("muestra que el servicio está disponible con la hora de Santo Domingo", async ({ estadoPage }) => {
    await estadoPage.abrir();

    await expect(estadoPage.titulo).toHaveText("Estado del servicio");
    await expect(estadoPage.disponible).toHaveText("El servicio está disponible");
    await expect(estadoPage.hora).toHaveText(/^\d{2}:\d{2}$/);
    expect(await estadoPage.desbordaHorizontalmente()).toBe(false);
  });

  test("si la base está apagada muestra el mensaje en español y permite reintentar", async ({ estadoPage }) => {
    await estadoPage.simularBaseApagada();
    await estadoPage.abrir();

    await expect(estadoPage.error.raiz).toContainText("El servicio no está disponible por ahora");

    await estadoPage.reintentar.click();
    await expect(estadoPage.disponible).toBeVisible();
  });
});
