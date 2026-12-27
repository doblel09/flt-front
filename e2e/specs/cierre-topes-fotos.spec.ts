import { expect, test } from "../fixtures";
import { FilesApiPage } from "../pages/FilesApiPage";
import { solidPng } from "../support/images";

// Tope de fotos sin usar por visitante (028.9, END-08): con 12 fotos subidas y sin orden, la siguiente da 429 y la pantalla muestra el
// mensaje aprobado. Las fotos quedan sin usar hasta que vencen (24 h) y el E2E sale de una sola dirección, así que este spec corre al final
// de los que suben fotos (el orden alfabético de los cierre-*: después de cierre-reparacion*, antes de cierre-ubicacion). No necesita sesión.
// El límite de 10 subidas por hora (SUBIDAS_DEMASIADAS) se sube en el compose del E2E como los demás; su mensaje se prueba en el componente.
const UNCLAIMED_MESSAGE = "Ya tienes 12 fotos sin usar. Termina tu solicitud o intenta más tarde.";
const MAX_ATTEMPTS = 14;

test.describe("Tope de fotos sin usar (END-08)", () => {
  test("a la foto número 13 sin usar el servidor responde 429 y el formulario muestra el mensaje aprobado", async ({ page, repairEquipmentPage: equipment }) => {
    const files = new FilesApiPage(page.request);
    let blocked = 0;
    let body: { code?: string; message?: string } = {};
    for (let i = 0; i < MAX_ATTEMPTS && blocked === 0; i++) {
      const response = await files.upload(solidPng(4, 4, [i * 10, 40, 90]), `tope-${i}.png`, "image/png");
      if (response.status() === 429) {
        blocked = response.status();
        body = (await response.json()) as typeof body;
      } else expect(response.status()).toBe(201);
    }
    expect(blocked, "el servidor debía cortar antes de 14 fotos sin usar").toBe(429);
    expect(body.code).toBe("FOTOS_SIN_RECLAMAR_MAXIMAS");
    expect(body.message).toBe(UNCLAIMED_MESSAGE);

    // La pantalla muestra el mensaje del servidor bajo la foto y deja reintentar.
    await equipment.open();
    await equipment.addPhotos([{ name: "tope.png", mimeType: "image/png", buffer: solidPng(4, 4, [200, 40, 90]) }]);
    await expect(equipment.photo("tope.png")).toHaveAttribute("data-status", "failed");
    await expect(equipment.photoError("tope.png")).toHaveText(UNCLAIMED_MESSAGE);
  });
});
