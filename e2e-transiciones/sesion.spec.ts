// Flujos de sesión como usuario real, en teléfono y computadora: entrar,
// cerrar sesión (jugadora y dueño), otras pestañas, volver atrás después de
// salir, sesión vencida y cambio de rol. Misma vara que las transiciones:
// cada toque tiene que responder al instante (nada congelado) y terminar
// donde la persona espera, sin mostrar pantallas privadas sin sesión.
// Usa las cuentas ficticias de scripts/staging/seed.sql en la base LOCAL.
import { expect, test, type Page } from "@playwright/test";

const CLAVE_STAGING = "Staging-2026!"; // cuentas ficticias de scripts/staging/seed.sql
const ANA = "ana@staging.test";
const DUENO = "dueno@staging.test";
const RESPUESTA_MAX_MS = 250;

const esEscritorio = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

/** Toca y devuelve cuánto tardó en verse `señal` (la respuesta visible al toque). */
async function tocarYMedir(page: Page, tocar: () => Promise<void>, señal: string) {
  const t0 = Date.now();
  await tocar();
  await page.getByText(señal).first().waitFor({ state: "visible", timeout: 5_000 });
  return Date.now() - t0;
}

async function entrar(page: Page, correo: string, destino: RegExp) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Contraseña").fill(CLAVE_STAGING);
  const ms = await tocarYMedir(page, () => page.getByRole("button", { name: "Entrar" }).click(), "Entrando…");
  expect(ms, "Entrar responde al toque").toBeLessThan(RESPUESTA_MAX_MS);
  await page.waitForURL(destino, { timeout: 15_000 });
}

/** Botón de cerrar sesión visible según el tamaño de pantalla y el rol. */
async function botonCerrarSesion(page: Page, rol: "jugadora" | "dueño") {
  if (rol === "jugadora") {
    if (esEscritorio(page)) return page.getByRole("banner").getByRole("button", { name: "Cerrar sesión" });
    await page.getByRole("link", { name: "Perfil" }).last().click();
    await page.waitForURL(/\/futbolero\/perfil/);
    return page.getByRole("main").getByRole("button", { name: "Cerrar sesión" });
  }
  if (esEscritorio(page)) return page.getByRole("complementary").getByRole("button", { name: "Cerrar sesión" });
  await page.getByRole("link", { name: "Más" }).last().click();
  await page.waitForURL(/\/admin\/mas/);
  return page.getByRole("main").getByRole("button", { name: "Cerrar sesión" });
}

async function cerrarSesionYVerificar(page: Page, rol: "jugadora" | "dueño") {
  const boton = await botonCerrarSesion(page, rol);
  await expect(boton).toBeVisible();
  const ms = await tocarYMedir(page, () => boton.click(), "Cerrando sesión…");
  expect(ms, "Cerrar sesión responde al toque").toBeLessThan(RESPUESTA_MAX_MS);
  await page.waitForURL(/\/login\?sesion=cerrada/, { timeout: 10_000 });
  await expect(page.getByText("Cerraste sesión.")).toBeVisible();
}

test.describe("sesión", () => {
  test("jugadora: entrar, cerrar sesión y Atrás no vuelve a lo privado", async ({ page }) => {
    await entrar(page, ANA, /\/futbolero(\/|$)/);
    await page.getByRole("link", { name: "Mis reservas" }).last().click();
    await page.waitForURL(/\/futbolero\/reservas/);
    await cerrarSesionYVerificar(page, "jugadora");

    await page.goBack();
    await page.waitForLoadState("load");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText("Mis reservas")).toHaveCount(0);
  });

  test("dueño: entrar, cerrar sesión y Atrás no vuelve a lo privado", async ({ page }) => {
    await entrar(page, DUENO, /\/admin(\/|$)/);
    await cerrarSesionYVerificar(page, "dueño");

    await page.goBack();
    await page.waitForLoadState("load");
    await expect(page).toHaveURL(/\/login/);
  });

  test("cerrar sesión en una pestaña saca también a las otras", async ({ page, context }) => {
    await entrar(page, ANA, /\/futbolero(\/|$)/);
    const otra = await context.newPage();
    await otra.goto("/futbolero/reservas");
    await expect(otra).toHaveURL(/\/futbolero\/reservas/);

    await cerrarSesionYVerificar(page, "jugadora");
    await otra.waitForURL(/\/login/, { timeout: 5_000 });
  });

  test("sesión vencida: el siguiente toque lleva al login y vuelve a donde iba", async ({ page, context }) => {
    await entrar(page, ANA, /\/futbolero(\/|$)/);
    // Sin cookies de Supabase es lo mismo que una sesión vencida o revocada.
    const cookies = await context.cookies();
    await context.clearCookies();
    await context.addCookies(cookies.filter((c) => !c.name.startsWith("sb-")));

    await page.getByRole("link", { name: "Mis reservas" }).last().click();
    await page.waitForURL(/\/login\?next=%2Ffutbolero%2Freservas/, { timeout: 10_000 });
    await expect(page.getByText("Entrá a tu cuenta para seguir donde estabas.")).toBeVisible();

    await page.getByLabel("Correo").fill(ANA);
    await page.getByLabel("Contraseña").fill(CLAVE_STAGING);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(/\/futbolero\/reservas/, { timeout: 15_000 });
  });

  test("cambio de rol: cada cuenta queda en su lado de la app", async ({ page, context }) => {
    await entrar(page, ANA, /\/futbolero(\/|$)/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/futbolero(\/|$)/);
    await cerrarSesionYVerificar(page, "jugadora");

    await context.clearCookies();
    await entrar(page, DUENO, /\/admin(\/|$)/);
    await page.goto("/futbolero/canchas");
    await expect(page).toHaveURL(/\/admin(\/|$)/);
  });
});
