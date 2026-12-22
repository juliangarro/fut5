import { test, expect } from "@playwright/test";
import { sembrarCanchaConSlot, limpiar, type CanchaSembrada } from "./helpers/db";
import { loginComo } from "./helpers/auth";
import { comprobanteDePrueba } from "./helpers/fixtures";

// Camino dorado 1 de TESTING.md Fase 6: buscar cancha -> ver detalle ->
// reservar slot -> subir comprobante -> ver estado "pendiente de
// validación". Corre contra next dev + el Supabase local (ver
// playwright.config.ts) — nunca contra producción.
test.describe("Camino dorado: futbolero reserva y sube comprobante", () => {
  let seed: CanchaSembrada;

  test.beforeAll(async () => {
    seed = await sembrarCanchaConSlot();
  });

  test.afterAll(async () => {
    await limpiar({ canchaId: seed.canchaId, adminId: seed.adminId });
  });

  test("de la búsqueda al comprobante enviado", async ({ page }) => {
    const email = `e2e-futbolero-${Date.now()}@example.com`;
    await loginComo(page, email, "futbolero");

    await page.goto("/futbolero/canchas");
    await page.getByRole("button", { name: "Filtros" }).click();
    await page.getByLabel("Nombre de la cancha").fill(seed.nombreCancha);
    await page.getByRole("button", { name: "Ver canchas" }).click();
    // El slot sembrado es "mañana" (ver helpers/db.ts): el segundo día.
    await page.getByRole("group", { name: "Día", exact: true }).getByRole("button").nth(1).click();
    await page.getByRole("link", { name: `Ver ${seed.nombreCancha}` }).click();
    await expect(page.getByRole("heading", { name: seed.nombreCancha })).toBeVisible();

    // El día elegido en Buscar sigue puesto.
    await page.getByRole("button", { name: /^6:00\sp\.m\./ }).click();
    await page.getByRole("button", { name: "Apartar y pagar" }).click();

    await page.waitForURL(/\/futbolero\/reservas\/.+/);
    await expect(page.getByRole("heading", { name: "Pagá por SINPE Móvil" })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(comprobanteDePrueba());
    await page.getByRole("button", { name: "Enviar a la cancha" }).click();
    await expect(page.getByRole("heading", { name: "Listo, ya enviaste el pago" })).toBeVisible();
    await expect(page.getByText("En revisión")).toBeVisible();
  });
});
