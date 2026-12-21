import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Regresión visual (revisión de UI, fase 1–2): mismas reglas que E2E —
// corre contra la base LOCAL de `supabase start`, nunca contra producción.
// Primera vez: `npm run test:visual -- --update-snapshots` para crear las
// capturas base; después cualquier desalineo o recorte rompe el test.
export default defineConfig({
  ...base,
  testDir: "./e2e-visual",
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled", caret: "hide" },
  },
  projects: [
    { name: "telefono", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: "tableta", use: { browserName: "chromium", viewport: { width: 768, height: 1024 } } },
    { name: "escritorio", use: { browserName: "chromium", viewport: { width: 1280, height: 800 } } },
  ],
});
