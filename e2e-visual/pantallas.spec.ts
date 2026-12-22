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
  // La fecha de hoy en el panel del dueño ("Lunes 21 de diciembre"): sin
  // máscara, la captura fallaba cada día aunque el diseño no cambiara.
  page.getByText(/^(lunes|martes|miércoles|jueves|viernes|sábado|domingo) \d{1,2} de /i),
  // Botón de Next.js en modo dev: puede mostrar avisos que no son del diseño.
  page.locator("nextjs-portal"),
];

// El sufijo al azar de los nombres sembrados cambia de ancho según sus letras
// y a veces parte el nombre en dos líneas: la máscara tapa el texto pero no
// el cambio de alto. Se fija el sufijo antes de capturar.
async function fijarSufijos(page: Page) {
  await page.evaluate(() => {
    const patron = /(E2E |e2e-[a-z]+-)[0-9a-f]{8}/g;
    const caminante = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = caminante.nextNode(); n; n = caminante.nextNode()) {
      if (n.nodeValue && patron.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(patron, "$100000000");
      patron.lastIndex = 0;
    }
    for (const campo of document.querySelectorAll<HTMLInputElement>("input, textarea")) {
      if (patron.test(campo.value)) campo.value = campo.value.replace(patron, "$100000000");
      patron.lastIndex = 0;
    }
  });
}

async function captura(page: Page, nombre: string) {
  await page.waitForLoadState("networkidle");
  await fijarSufijos(page);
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

  test("dueño: inicio, pagos, agenda, ficha de cancha y más", async ({ page }) => {
    await loginComo(page, datos.adminEmail, "admin_cancha");
    await page.goto("/admin");
    await captura(page, "admin-panel");
    await page.goto("/admin/validaciones");
    await captura(page, "admin-validaciones");
    await page.goto("/admin/agenda");
    await captura(page, "admin-agenda");
    await page.goto(`/admin/canchas/${datos.canchaId}`);
    await captura(page, "admin-ficha-cancha");
    await page.goto("/admin/mas");
    await captura(page, "admin-mas");
    await page.goto("/admin/insights");
    await captura(page, "admin-negocio");
  });
});
