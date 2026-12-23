import { request as playwrightRequest } from "@playwright/test";
import { expect, test } from "../fixtures";
import { FilesApiPage, TINY_PNG } from "../pages/FilesApiPage";

// E2E-18: fotos con enlace temporal. El enlace dura 10 segundos en este entorno (Storage__UrlTtlSeconds).
test.describe("Archivos con enlace temporal (E2E-18)", () => {
  test("la foto se abre con un enlace temporal solo para el panel, y el enlace vence", async ({ page, signInAs }) => {
    const anonymousContext = await playwrightRequest.newContext();
    try {
      const anonymous = new FilesApiPage(anonymousContext);

      // El cliente sube su foto sin cuenta.
      const upload = await anonymous.upload(TINY_PNG, "puerta.png", "image/png");
      expect(upload.status()).toBe(201);
      const { id } = (await upload.json()) as { id: string };

      // ARC-03: sin sesión del panel no se entrega.
      expect((await anonymous.open(id)).status()).toBe(403);

      // Con sesión del técnico, la API redirige a un enlace temporal y la imagen carga.
      await signInAs("technician");
      const files = new FilesApiPage(page.request);
      const redirect = await files.open(id);
      expect(redirect.status()).toBe(302);
      const link = redirect.headers()["location"];
      expect(link).toContain("X-Amz-Signature");

      const image = await files.openTemporary(link);
      expect(image.status()).toBe(200);
      expect(image.headers()["content-type"]).toBe("image/png");
      expect((await image.body()).length).toBeGreaterThan(0);

      // ARC-02: el enlace sirve para un solo archivo; si se cambia el archivo, falla.
      expect((await files.openTemporary(link.replace(/\/[0-9a-f]{32}\.png/, "/00000000000000000000000000000000.png"))).status()).toBe(403);

      // ARC-02: al vencer deja de abrir (sin esperas fijas: se vuelve a pedir hasta que cierre).
      // Garage responde 400 («la solicitud venció») y no 403; lo que importa es que ya no entrega la imagen.
      await expect.poll(async () => (await files.openTemporary(link)).status(), { timeout: 25_000, intervals: [1000] }).toBeGreaterThanOrEqual(400);
    } finally {
      await anonymousContext.dispose();
    }
  });

  test("un PDF con nombre de foto se rechaza por su contenido (ARC-04)", async () => {
    const anonymousContext = await playwrightRequest.newContext();
    try {
      const response = await new FilesApiPage(anonymousContext).upload(Buffer.from("%PDF-1.7\n1 0 obj\n"), "foto.png", "image/png");
      expect(response.status()).toBe(400);
      expect(((await response.json()) as { code: string }).code).toBe("ARCHIVO_INVALIDO");
    } finally {
      await anonymousContext.dispose();
    }
  });
});
