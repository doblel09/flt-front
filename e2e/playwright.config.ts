import { defineConfig, devices } from "@playwright/test";

const SPECS_AFTER_FIRST_ACCESS = /primer-acceso\.spec\.ts/;
// Los que cambian datos (la contraseña del vendedor, desactivar al técnico) corren al final, cuando nada más los necesita.
const CLOSING_SPECS = /cierre-.*\.spec\.ts/;

// Las pruebas esperan la aplicación ya levantada (docker compose up). No arrancan servidores.
export default defineConfig({
  testDir: "./specs",
  globalSetup: "./global-setup.ts",
  // Un solo worker: los códigos de un solo uso se reparten en orden entre las pruebas (ver support/users.ts).
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0, // reintentar gastaría códigos y sumaría intentos fallidos
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    // Primero celular: 360 px de ancho. El primer acceso corre antes que todo lo demás.
    {
      name: "primer-acceso",
      testMatch: SPECS_AFTER_FIRST_ACCESS,
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 740 } },
    },
    {
      name: "movil-360",
      testIgnore: [SPECS_AFTER_FIRST_ACCESS, CLOSING_SPECS],
      dependencies: ["primer-acceso"],
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 740 } },
    },
    {
      name: "escritorio",
      testIgnore: [SPECS_AFTER_FIRST_ACCESS, CLOSING_SPECS],
      dependencies: ["primer-acceso"],
      use: { ...devices["Desktop Chrome"] },
    },
    // Cierre: primero en celular (todo), después en escritorio (solo lo que se puede repetir sin consecuencias).
    {
      name: "cierre-movil",
      testMatch: CLOSING_SPECS,
      dependencies: ["movil-360", "escritorio"],
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 740 } },
    },
    {
      name: "cierre-escritorio",
      testMatch: /cierre-usuarios\.spec\.ts/,
      dependencies: ["cierre-movil"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
