import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Medición de transiciones entre pantallas y recorrido completo como
// usuario real (npm run test:transiciones).
// Mismas reglas que E2E: base LOCAL de `supabase start`, nunca producción.
// Corre sobre un build de producción (next start) porque el prefetch de
// <Link>, que decide si el toque responde al instante, solo existe ahí.
const PORT = 3100;

export default defineConfig({
  ...base,
  testDir: "./e2e-transiciones",
  outputDir: "test-results/transiciones",
  timeout: 120_000,
  use: {
    ...base.use,
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    video: { mode: "on", size: { width: 390, height: 844 } },
  },
  webServer: {
    ...(base.webServer as Exclude<typeof base.webServer, unknown[] | undefined>),
    command: `npx next build && npx next start --port ${PORT}`,
    timeout: 300_000,
  },
  projects: [
    { name: "telefono", use: { browserName: "chromium" } },
    // El recorrido completo también en computadora.
    {
      name: "escritorio",
      testMatch: /recorrido|sesion/,
      use: {
        browserName: "chromium",
        viewport: { width: 1280, height: 800 },
        isMobile: false,
        hasTouch: false,
        deviceScaleFactor: 1,
        video: { mode: "on", size: { width: 1280, height: 800 } },
      },
    },
  ],
});
