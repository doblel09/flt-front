import { request } from "@playwright/test";
import { rmSync } from "node:fs";
import path from "node:path";
import { seedFailedEmails } from "./support/emails";
import { codeForStep, currentStep } from "./support/totp";
import { credentialsOf, saveSecret, writeState } from "./support/users";
import type { RoleKey } from "./support/users";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

/**
 * Da de alta el segundo paso del técnico y del vendedor por la API, y guarda sus claves (archivo ignorado por git).
 * El administrador se deja sin alta a propósito: su primer acceso se prueba por la pantalla (primer-acceso.spec.ts).
 */
export default async function globalSetup() {
  rmSync(path.resolve(__dirname, ".auth"), { recursive: true, force: true });
  writeState({});

  const api = await request.newContext({ baseURL: API_URL });
  try {
    for (const role of ["technician", "salesperson"] as RoleKey[]) {
      const { email, password } = credentialsOf(role);

      const login = await api.post("/v1/auth/login", { data: { email, password } });
      if (!login.ok()) throw new Error(`No se pudo iniciar sesión como ${role} (${login.status()}). ¿La API está levantada y con los usuarios iniciales?`);
      if ((await login.json()).step !== "EnrollSecondStep") {
        throw new Error(`${role} ya tiene el segundo paso dado de alta: el E2E necesita una base limpia. Ejecuta «docker compose down -v» y levanta de nuevo.`);
      }

      const enrollment = await (await api.post("/v1/auth/second-step/enrollment")).json();
      const step = currentStep();
      const confirm = await api.post("/v1/auth/second-step/enrollment/confirm", { data: { code: codeForStep(enrollment.secretKey, step) } });
      if (!confirm.ok()) throw new Error(`No se pudo dar de alta el segundo paso de ${role} (${confirm.status()}).`);
      saveSecret(role, enrollment.secretKey, step);
    }
  } finally {
    await api.dispose();
  }

  seedFailedEmails(); // para correos-no-enviados.spec.ts
}
