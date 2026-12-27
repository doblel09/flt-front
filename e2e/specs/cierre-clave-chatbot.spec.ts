import { expect, test } from "../fixtures";

// Clave del chatbot (027). Crea y anula claves: al terminar no deja ninguna activa (el máximo es 2) y no toca nada más.
// Del canal de las órdenes (BOT-09) no hay nada que ver aquí: ningún DTO ni pantalla lo expone, lo cubren las pruebas de integración.
test.describe("Clave del chatbot (BOT-02, BOT-10)", () => {
  test("el administrador crea una clave, la ve una vez, la usa, rota a una segunda y anula la primera", async ({
    signInAs, settingsPage, chatbotKeys: keys, chatbotApi,
  }) => {
    await signInAs("administrator");
    await settingsPage.open();
    await keys.revokeAllActive();

    try {
      // Crear: la clave nace oculta y se lee con «Ver clave», solo en el diálogo «Clave creada».
      const first = await keys.create("e2e primera");
      await expect(keys.secretDialog).toContainText("No se vuelve a mostrar. Guárdala en las credenciales de n8n.");
      expect(await settingsPage.overflowsHorizontally()).toBe(false);

      // Cerrar pide confirmación: «Volver» conserva el diálogo y la clave; «Cerrar de todos modos» la suelta.
      await keys.tryToClose();
      await expect(keys.closeConfirmation).toContainText("¿Cerrar sin guardar la clave?");
      await keys.goBackFromClosing();
      await expect(keys.secret).toHaveText(first);
      await keys.finishSecretDialog();
      await keys.expectSecretGone(first);
      await keys.expectActive("e2e primera");
      await expect(keys.entry("e2e primera")).toContainText(`${first.slice(0, 12)}…`);
      await expect(keys.entry("e2e primera")).toContainText("Nunca usada");

      // Usarla: el chatbot entra a /v1/bot y no al panel; sin clave, o con la conversación sola, no entra.
      expect(await chatbotApi.pingStatus(first)).toBe(200);
      expect(await chatbotApi.pingName(first)).toBe("e2e primera");
      expect(await chatbotApi.panelStatus(first)).toBe(401);
      expect(await chatbotApi.pingStatus()).toBe(401);
      expect(await chatbotApi.pingStatus(undefined, { "X-Conversation-Id": "e2e-conversacion" })).toBe(401);
      expect(await chatbotApi.pingStatus(`${first.slice(0, -1)}${first.endsWith("A") ? "B" : "A"}`)).toBe(401);

      // Rotar: una segunda activa, las dos sirven y con dos no se puede crear otra.
      const second = await keys.create("e2e segunda");
      await keys.finishSecretDialog();
      expect(await chatbotApi.pingStatus(first)).toBe(200);
      expect(await chatbotApi.pingStatus(second)).toBe(200);
      await expect(keys.limitNotice).toContainText("Ya hay 2 claves activas. Anula una para crear otra.");
      await expect(keys.createButton).toBeDisabled();

      // Anular la primera corta al chatbot en la siguiente petición; la segunda sigue.
      await keys.revoke("e2e primera");
      expect(await chatbotApi.pingStatus(first)).toBe(401);
      expect(await chatbotApi.pingStatus(second)).toBe(200);
      await expect(keys.limitNotice).toHaveCount(0);
      await expect(keys.createButton).toBeEnabled();
      await expect(keys.entry("e2e primera")).toContainText("Anulada");
      expect(await settingsPage.overflowsHorizontally()).toBe(false);

      // Recargar: la lista solo muestra el inicio de cada clave, nunca la completa.
      await settingsPage.open();
      await keys.expectLoaded();
      await keys.expectSecretGone(second);
      await expect(keys.entry("e2e segunda")).toContainText(`${second.slice(0, 12)}…`);
      await expect(keys.entry("e2e segunda")).toContainText("Hoy");
    } finally {
      await keys.revokeAllActive();
    }
  });

  test("pedir un nombre: sin él no se crea la clave", async ({ signInAs, settingsPage, chatbotKeys: keys }) => {
    await signInAs("administrator");
    await settingsPage.open();
    await keys.expectLoaded();

    await keys.createButton.click();
    await keys.saveButton.click();

    await expect(keys.nameError).toHaveText("Escribe el nombre de la clave.");
    await expect(keys.secretDialog).toHaveCount(0);
  });

  test("el técnico no ve la sección en Ajustes", async ({ signInAs, settingsPage, chatbotKeys: keys }) => {
    await signInAs("technician");
    await settingsPage.open();
    await settingsPage.expectLoaded();

    await expect(keys.section).toHaveCount(0);
    await expect(settingsPage.usersTitle).toHaveCount(0);
  });
});
