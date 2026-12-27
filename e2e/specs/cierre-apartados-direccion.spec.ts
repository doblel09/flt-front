import { expect, test } from "../fixtures";
import { attempt } from "../support/cleanup";

// Tope de apartados por dirección (028.95: APD-01, APD-03). Todo el E2E sale de una sola dirección.
//
// Cada apartado se pide sin cookie (un contexto de petición nuevo por llamada): el tope por visitante (2) no aplica y lo único que
// cuenta es la dirección. A la 7.ª hora del mismo área la API responde 429 APARTADOS_DIRECCION_MAXIMOS; soltar una permite apartar de nuevo.
// Un apartado vencido no suma, pero vencer toma 10 minutos: eso (y que otra dirección no se afecte, que pide una red de confianza
// que este compose no configura) lo cubren las pruebas de integración del backend (HoldAddressLimitTests).
//
// Un solo inicio de sesión de administrador (el E2E está cerca del tope de la ventana de códigos): publica horas en el día 6 de
// intercomunicación (el mismo de cierre-cabeceras-seguridad, que lo cierra al terminar), y al final suelta todo y lo cierra.
// El límite de 20 creaciones por hora se sube en este compose (RateLimits__Holds__PermitLimit); lo cubren las pruebas del backend.
const DAY = 6;
const NEXT_DAY = 7;
const MAX = 6;
const MESSAGE = "Hay demasiadas horas apartadas desde tu conexión. Termina tu solicitud o intenta más tarde.";

test.describe("Tope de apartados por dirección (APD-01)", () => {
  test("una dirección sin cookie no pasa de 6 apartados en un área, y soltar uno la deja apartar otra vez", async ({ signInAs, visitorLimits: limits }) => {
    test.setTimeout(120_000);
    await signInAs("administrator");

    const cleanup: (() => Promise<unknown>)[] = [];
    try {
      // Dos días publicados: un día de 08:00 a 17:00 da solo unas 6 horas y hacen falta al menos 7 libres en el área.
      const dates = [await limits.publishDay(DAY), await limits.publishDay(NEXT_DAY)];
      cleanup.push(() => limits.closeDay(DAY));
      cleanup.push(() => limits.closeDay(NEXT_DAY));
      const nextFree = async () => {
        for (const date of dates) {
          const free = await limits.freeHours(date);
          if (free.length > 0) return { date, start: free[0] };
        }
        throw new Error("no quedan horas libres en los dos días publicados");
      };

      const ids: string[] = [];
      for (let i = 0; i < MAX; i++) {
        const slot = await nextFree();
        const held = await limits.holdWithoutCookie(slot.date, slot.start);
        expect(held.status, `el apartado ${i + 1} debe pasar (código ${held.code})`).toBe(200);
        ids.push(held.id!);
        const id = held.id!;
        cleanup.push(() => limits.releaseWithoutCookie(id));
      }

      // El 7.º, sin cookie y desde la misma dirección: 429 con el código y el mensaje del tope.
      const slot7 = await nextFree();
      const seventh = await limits.holdWithoutCookie(slot7.date, slot7.start);
      expect(seventh.status, `7.º apartado: ${seventh.code} ${seventh.message}`).toBe(429);
      expect(seventh.code).toBe("APARTADOS_DIRECCION_MAXIMOS");
      expect(seventh.message).toBe(MESSAGE);

      // Soltar uno deja espacio: se puede apartar otra hora; y vuelve a topar.
      await limits.releaseWithoutCookie(ids[0]);
      const slotAgain = await nextFree();
      const again = await limits.holdWithoutCookie(slotAgain.date, slotAgain.start);
      expect(again.status, "al soltar uno debe poder apartar otra vez").toBe(200);
      const againId = again.id!;
      cleanup.push(() => limits.releaseWithoutCookie(againId));

      const slotBlocked = await nextFree();
      const blocked = await limits.holdWithoutCookie(slotBlocked.date, slotBlocked.start);
      expect(blocked.status).toBe(429);
      expect(blocked.code).toBe("APARTADOS_DIRECCION_MAXIMOS");
    } finally {
      for (const step of cleanup.reverse()) await attempt("limpieza de cierre-apartados-direccion", step);
    }
  });
});
