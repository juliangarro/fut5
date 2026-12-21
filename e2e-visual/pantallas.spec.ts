// Capturas a 3 anchos (teléfono, tableta, escritorio): npm run test:visual.
import { expect, test, type Page } from "@playwright/test";
import { loginComo } from "../e2e/helpers/auth";
import { limpiar, sembrarReservaPendiente } from "../e2e/helpers/db";

// Una captura por pantalla y por ancho (teléfono, tableta, escritorio).
// Lo que cambia en cada corrida (nombres sembrados con sufijo al azar,
// fechas, contadores de tiempo) va enmascarado para que solo falle por
// cambios reales de diseño: desalineos, recortes, desbordes.
const dinamico = (page: Page) => [
  page.getByText(/Cancha E2E/),
  page.getByText(/e2e-/),
  page.locator("time"),
  page.getByText(/Vence/),
  // "N horarios esta semana" cambia con la hora del día en que corre.
  page.getByText(/esta semana/),
  // Botón de Next.js en modo dev: puede mostrar avisos que no son del diseño.
  page.locator("nextjs-portal"),
];

async function captura(page: Page, nombre: string) {
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveScreenshot(`${nombre}.png`, { fullPage: true, mask: dinamico(page) });
}

test.describe("visitante", () => {
  test("login", async ({ page }) => {
    await page.goto("/login");
    await captura(page, "login");
  });
  test("registro", async ({ page }) => {
    await page.goto("/register");
    await captura(page, "registro");
  });
  test("recuperar", async ({ page }) => {
    await page.goto("/recuperar");
    await captura(page, "recuperar");
  });
  test("404", async ({ page }) => {
    await page.goto("/no-existe");
    await captura(page, "404");
  });
  test("pago con enlace vencido", async ({ page }) => {
    await page.goto("/pago/00000000-0000-0000-0000-000000000000");
    await captura(page, "pago-invalido");
  });
});

test.describe("futbolero y dueño", () => {
  let datos: Awaited<ReturnType<typeof sembrarReservaPendiente>>;

  test.beforeAll(async () => {
    datos = await sembrarReservaPendiente();
  });
  test.afterAll(async () => {
    await limpiar({ canchaId: datos.canchaId, adminId: datos.adminId, futboleroId: datos.futboleroId });
  });

  test("futbolero: lista y detalle de cancha", async ({ page }) => {
    await loginComo(page, datos.futboleroEmail, "futbolero");
    await page.goto("/futbolero/canchas");
    await captura(page, "futbolero-canchas");
    await page.goto(`/futbolero/canchas/${datos.canchaId}`);
    await captura(page, "futbolero-detalle-cancha");
    await page.goto("/futbolero/reservas");
    await captura(page, "futbolero-reservas");
    await page.goto("/futbolero/perfil");
    await captura(page, "futbolero-perfil");
  });

  test("dueño: panel, validaciones y horarios", async ({ page }) => {
    await loginComo(page, datos.adminEmail, "admin_cancha");
    await page.goto("/admin");
    await captura(page, "admin-panel");
    await page.goto("/admin/validaciones");
    await captura(page, "admin-validaciones");
    await page.goto(`/admin/canchas/${datos.canchaId}/slots/nueva`);
    await captura(page, "admin-horarios");
    await page.goto("/admin/mas");
    await captura(page, "admin-mas");
  });
});
