import { defineConfig } from "@playwright/test";

// Recorrido con las cuentas ficticias contra el staging REAL (no levanta la
// app ni una base local). Nunca apuntar a producción: el spec lo verifica.
export default defineConfig({
  testDir: "./e2e-staging",
  outputDir: "test-results/staging-fallas",
  timeout: 180_000,
  expect: { timeout: 15_000 },
  // Los dos proyectos usan las mismas cuentas y horas: uno detrás del otro.
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.STAGING_URL ?? "https://dale-cancha-staging.vercel.app",
    browserName: "chromium",
    locale: "es-CR",
    timezoneId: "America/Costa_Rica",
    actionTimeout: 15_000,
  },
  projects: [
    { name: "telefono", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "escritorio", use: { viewport: { width: 1512, height: 772 } } },
  ],
});
