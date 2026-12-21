import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// TEMPORAL: recorrido de usabilidad con capturas (rama de prueba, no se mergea).
export default defineConfig({
  ...base,
  testDir: "./e2e-recorrido",
  projects: [
    { name: "telefono", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
    { name: "escritorio", use: { browserName: "chromium", viewport: { width: 1280, height: 800 } } },
  ],
});
