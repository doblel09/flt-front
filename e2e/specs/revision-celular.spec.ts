import { expect, test } from "../fixtures";

// Primero celular: 360 px de ancho, también en el proyecto de escritorio.
test.use({ viewport: { width: 360, height: 740 } });

// Todas las pantallas públicas construidas. Las de reparación sin datos mandan al primer paso; las de acceso con
// enlace sin código o una orden que no existe muestran su aviso: también se revisan.
// Segundo valor: respuestas de la API que la pantalla espera y el navegador anota en la consola.
const SCREENS: [string, number[]?][] = [
  ["/"],
  ["/nosotros"],
  ["/contacto"],
  ["/terminos"],
  ["/estado"],
  ["/acceso"],
  ["/acceso/recuperar"],
  ["/acceso/recuperar/enviado"],
  ["/acceso/contrasena"],
  ["/reparar"],
  ["/reparar/ubicacion"],
  ["/reparar/cita"],
  ["/reparar/confirmar"],
  ["/mi-orden/ORDEN-QUE-NO-EXISTE", [404]],
];

test.describe("Revisión en celular de las pantallas públicas (018)", () => {
  for (const [path, expectedStatuses] of SCREENS) {
    test(`${path} cabe en 360 px y no deja errores en la consola`, async ({ mobileReview }) => {
      await mobileReview.open(path, expectedStatuses);

      expect(await mobileReview.overflowsHorizontally(), `desborde horizontal en ${mobileReview.finalPath}: ${(await mobileReview.overflowingElements()).join(", ")}`).toBe(false);
      expect(mobileReview.consoleErrors).toEqual([]);
    });
  }
});
