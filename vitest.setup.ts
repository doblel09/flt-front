import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";
import { resetViewport, setViewport } from "./test-utils/viewport";

// jsdom mide 1024 px de ancho: se fija el celular (primero celular) y cada prueba elige otro ancho si lo necesita.
beforeEach(() => setViewport(360));
afterEach(() => {
  cleanup();
  resetViewport();
});
