import { expect, test } from "../fixtures";

// El nombre lo deja después de cierre-reparacion-citas y -facturas (Playwright ordena por nombre): usa las tarifas de cierre-ajustes y las horas que cierre-reparacion-citas publicó.
test.describe.configure({ mode: "serial" });

test.describe("Eliminación de datos (SEG-07)", () => {
  test("el administrador cierra una orden, no puede borrar con otra abierta y después borra los datos del cliente", async ({
    signInAs, ordersApi, ordersPanelPage: panel, customerDataErasurePage: erasure, orderTrackingPage: tracking,
  }) => {
    const days = await ordersApi.daysWithHours();
    const far = days[days.length - 1];
    const hours = await ordersApi.freeHours(far);
    // Dos órdenes del mismo cliente (se reconoce por el correo).
    const first = await ordersApi.create(far, hours[2], "borrar@correo.com");
    const second = await ordersApi.create(far, hours[4], "borrar@correo.com");

    await signInAs("administrator");
    await panel.openList();
    await panel.openOrder(first.id);
    await panel.approve.click();
    await expect(panel.status).toHaveText("Confirmada");
    await panel.evaluate.click();
    await expect(panel.status).toHaveText("Evaluada");
    await panel.registerPayment.click();
    await expect(panel.registerPayment).toHaveCount(0);
    await panel.close.click();
    await expect(panel.status).toHaveText("Cerrada");

    // La otra orden sigue abierta: no se borra nada.
    await erasure.erase();
    await expect(erasure.error).toContainText("No se puede borrar: el cliente tiene una orden abierta.");
    await expect(erasure.erasedOn).toHaveCount(0);
    expect(await erasure.overflowsHorizontally()).toBe(false);
    await erasure.back.click();

    // Se cierra la segunda y ya se puede borrar.
    await panel.open();
    await panel.openOrder(second.id);
    await panel.approve.click();
    await expect(panel.status).toHaveText("Confirmada");
    await panel.evaluate.click();
    await expect(panel.status).toHaveText("Evaluada");
    await panel.registerPayment.click();
    await expect(panel.registerPayment).toHaveCount(0);
    await panel.close.click();
    await expect(panel.status).toHaveText("Cerrada");

    await panel.open();
    await panel.openOrder(first.id);
    await erasure.erase();
    await expect(erasure.erasedOn).toContainText("Datos borrados el");
    await expect(erasure.open).toHaveCount(0);
    expect(await erasure.overflowsHorizontally()).toBe(false);

    // Se conserva al recargar y el seguimiento del cliente ya no existe.
    await panel.open();
    await panel.openOrder(first.id);
    await expect(erasure.erasedOn).toContainText("Datos borrados el");
    await tracking.open(`/mi-orden/${first.trackingCode}`);
    await expect(tracking.notFound).toBeVisible();
  });
});
