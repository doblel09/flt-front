import { defineConfig, devices } from "@playwright/test";

// Las pruebas esperan la aplicación ya levantada (docker compose up). No arrancan servidores.
export default defineConfig({
  testDir: "./specs",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    // Primero celular: 360 px de ancho.
    { name: "movil-360", use: { ...devices["Pixel 5"], viewport: { width: 360, height: 740 } } },
    { name: "escritorio", use: { ...devices["Desktop Chrome"] } },
  ],
});
