// El dueño y una jugadora usan staging de verdad, en teléfono y escritorio:
// agenda, horario semanal, ficha, y un pago de punta a punta (Ana reserva y
// manda el comprobante, el dueño lo rechaza, Ana lee el motivo). Todo lo que
// crea lo deshace: la hora queda libre y el horario agregado se borra.
import fs from "node:fs";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { comprobanteDePrueba } from "../e2e/helpers/fixtures";

const CLAVE = fs.readFileSync("scripts/staging/README.md", "utf8").match(/contraseña `([^`]+)`/)![1];
const NORTE = "5ea90000-0000-4000-8000-0000000000c1";
const NOMBRE = `<b>QA</b> Ñandú & "José"`;
const MOTIVO = `Prueba: no me llegó <i>nada</i> & "gracias"`;

async function entrar(browser: Browser, info: TestInfo, correo: string, errores: string[]) {
  const { viewport, isMobile, hasTouch, locale, timezoneId, baseURL } = info.project.use;
  const page = await (await browser.newContext({ viewport, isMobile, hasTouch, locale, timezoneId, baseURL })).newPage();
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => errores.push(`${new URL(page.url()).pathname}: ${e.message.slice(0, 200)}`));
  page.on("console", (m) => m.type() === "error" && errores.push(`${new URL(page.url()).pathname}: ${m.text().slice(0, 200)}`));
  page.on("response", (r) => r.status() >= 500 && errores.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`));
  // Staging está detrás del acceso de Vercel. La llave viaja en este único
  // pedido (no como encabezado global: también le llegaría a Supabase) y Vercel
  // deja una cookie en el contexto.
  if (process.env.VERCEL_BYPASS) {
    await page.context().request.get("/login", {
      headers: { "x-vercel-protection-bypass": process.env.VERCEL_BYPASS, "x-vercel-set-bypass-cookie": "true" },
    });
  }
  await page.goto("/login");
  expect(new URL(page.url()).host, "Vercel pide su propio acceso: falta el secreto VERCEL_BYPASS").toBe(new URL(baseURL!).host);
  await page.locator('input[type="email"]').fill(`${correo}@staging.test`);
  await page.locator('input[type="password"]').fill(CLAVE);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}

/** Captura en test-results/staging/<proyecto>/ y, de paso, que nada se salga de la pantalla. */
async function foto(page: Page, info: TestInfo, nombre: string) {
  await page.waitForFunction(() => !document.querySelector('[data-slot="skeleton"]')).catch(() => {});
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => ({
    sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    alto: document.documentElement.scrollHeight,
    palabras: (document.querySelector("main") ?? document.body).innerText.split(/\s+/).length,
    controles: document.querySelectorAll("main a, main button, main input, main select").length,
  }));
  console.log(`MEDIDA ${info.project.name} ${nombre} palabras=${m.palabras} alto=${m.alto} controles=${m.controles}`);
  expect(m.sobra, `${nombre} se sale de la pantalla`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `test-results/staging/${info.project.name}/${nombre}.jpg`, type: "jpeg", quality: 70 });
}

test.beforeAll(({}, info) => {
  expect(info.project.use.baseURL, "solo contra staging").toMatch(/staging/);
});

test("dueño: inicio, agenda, canchas y negocio", async ({ browser }, info) => {
  const errores: string[] = [];
  const p = await entrar(browser, info, "dueno", errores);
  await p.goto("/admin");
  await expect(p.getByRole("heading", { name: "Hoy juegan" })).toBeVisible();
  await foto(p, info, "01-inicio");

  // Anotar y cancelar, con un nombre que rompería la página si no se escapara.
  await p.goto(`/admin/agenda?cancha=${NORTE}`);
  await foto(p, info, "02-agenda-hoy");
  const libre = p.locator("main button", { hasText: "Libre" }).first();
  const dias = p.getByRole("group", { name: "Día" }).getByRole("button");
  for (let i = 3; i < 8; i++) {
    await dias.nth(i).click();
    await p.waitForTimeout(300);
    if (await libre.count()) break;
  }
  await libre.click();
  await foto(p, info, "03-hora");
  await p.getByRole("button", { name: "Anotar reserva" }).click();
  await p.getByLabel("Nombre").fill(NOMBRE);
  await p.getByRole("button", { name: "Guardar reserva" }).click();
  const anotada = p.locator("main button", { hasText: "Ñandú" });
  await expect(anotada).toBeVisible();
  await expect(anotada).toContainText(NOMBRE);
  await foto(p, info, "04-anotada");
  await anotada.click();
  await p.getByRole("button", { name: "Cancelar reserva" }).click();
  await p.getByRole("button", { name: "Sí, cancelarla" }).click();
  await expect(anotada).toHaveCount(0);

  // Bloquear y deshacer.
  const bloqueadas = await p.locator("main button", { hasText: "Bloqueado" }).count();
  await libre.click();
  await p.getByRole("button", { name: "Bloquear", exact: true }).click();
  await expect(p.locator("main button", { hasText: "Bloqueado" })).toHaveCount(bloqueadas + 1);
  await p.getByRole("button", { name: "Deshacer" }).last().click();
  await expect(p.locator("main button", { hasText: "Bloqueado" })).toHaveCount(bloqueadas);

  // Horario semanal: agregar y borrar. Las 5:00 a.m. no chocan con nada.
  await p.goto(`/admin/canchas/${NORTE}`);
  await foto(p, info, "05-ficha");
  await p.getByRole("button", { name: "Agregar horario" }).click();
  await p.locator("label:has(input[name=dias])").nth(2).click();
  await p.getByLabel("Desde").selectOption("05:00");
  await p.getByLabel("Hasta").selectOption("06:00");
  await p.getByLabel("Precio (₡)").fill("9000");
  await foto(p, info, "06-agregar-horario");
  await p.getByRole("button", { name: "Guardar horario" }).click();
  const regla = p.locator("li", { hasText: /5:00\sa\.m\. a 6:00\sa\.m\./ });
  await expect(regla).toBeVisible();
  await regla.getByRole("button").click();
  await p.getByRole("button", { name: "Sí, borrarlo" }).click();
  await expect(regla).toHaveCount(0);

  // Un SINPE mal escrito no se guarda; volver a guardar el mismo, sí.
  await p.getByRole("link", { name: /Número SINPE/ }).click();
  const sinpe = p.locator("#numero_sinpe");
  const anterior = await sinpe.inputValue();
  await sinpe.fill("123");
  await p.getByRole("button", { name: "Guardar" }).click();
  await expect(p.getByText("celular de 8 dígitos")).toBeVisible();
  await sinpe.fill(anterior);
  await p.getByRole("button", { name: "Guardar" }).click();
  await expect(p.getByText("Cambios guardados.")).toBeVisible();

  for (const [ruta, nombre] of [
    ["/admin/mas", "07-mas"],
    ["/admin/canchas", "08-canchas"],
    ["/admin/reservas", "09-todas-las-reservas"],
    ["/admin/insights", "10-negocio"],
    ["/admin/avisos", "11-avisos"],
    ["/admin/clientes", "12-clientes"],
    ["/admin/resenas", "13-resenas"],
    ["/admin/perfil", "14-mi-negocio"],
  ]) {
    await p.goto(ruta);
    await foto(p, info, nombre);
  }
  await p.goto("/admin/horarios");
  await p.waitForURL(/\/admin\/agenda/);
  expect(errores).toEqual([]);
});

test("un pago de punta a punta: Ana paga, el dueño rechaza, Ana lee el motivo", async ({ browser }, info) => {
  const errores: string[] = [];
  const [ana, dueno] = [await entrar(browser, info, "ana", errores), await entrar(browser, info, "dueno", errores)];

  await ana.goto(`/futbolero/canchas/${NORTE}`);
  const dias = ana.getByRole("group", { name: "Día", exact: true }).getByRole("button");
  await expect(dias.first()).toBeVisible();
  const hora = ana.locator("main button", { hasText: /^\d+:\d\d\s[ap]\.m\./ }).first();
  for (let i = (await dias.count()) - 1; i >= 0; i--) {
    await dias.nth(i).click();
    await ana.waitForTimeout(300);
    if (await hora.count()) break;
  }
  await foto(ana, info, "18-ana-cancha");
  await hora.click();
  await ana.getByRole("button", { name: "Apartar y pagar" }).click();
  await ana.waitForURL(/\/futbolero\/reservas\/.+/);
  await expect(ana.getByRole("heading", { name: "Pagá por SINPE Móvil" })).toBeVisible();
  await foto(ana, info, "19-ana-pagar");
  await ana.locator('input[type="file"]').setInputFiles(comprobanteDePrueba());
  await ana.getByRole("button", { name: "Enviar a la cancha" }).click();
  await expect(ana.getByRole("heading", { name: "Listo, ya enviaste el pago" })).toBeVisible();
  const reservaId = new URL(ana.url()).pathname.split("/").pop()!;
  await foto(ana, info, "20-ana-en-revision");

  await dueno.goto("/admin");
  await foto(dueno, info, "21-inicio-con-pago");
  await expect(dueno.getByText(/Tenés \d+ pagos? por revisar/)).toBeVisible();
  // El aviso lleva justo a ese pago. Sale después de responder: puede tardar.
  const aviso = dueno.locator(`main a[href*="${reservaId}"]`);
  await expect(async () => {
    await dueno.goto("/admin/avisos");
    await expect(aviso).toContainText("Por revisar", { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await aviso.click();
  await expect(dueno.getByRole("heading", { name: /¿Te llegaron ₡/ })).toBeVisible();
  await foto(dueno, info, "22-pago");
  await dueno.getByRole("button", { name: "No, rechazar" }).click();
  await dueno.getByRole("button", { name: "Rechazar", exact: true }).click();
  await expect(dueno.getByText("Escribí por qué.")).toBeVisible();
  await dueno.getByLabel("Motivo").fill(MOTIVO);
  await foto(dueno, info, "23-motivo");
  await dueno.getByRole("button", { name: "Rechazar", exact: true }).click();
  await expect(dueno.getByText("Pago rechazado")).toBeVisible();

  // Ana lo ve sin recargar.
  await expect(ana.getByText("Rechazada", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(ana.getByText(MOTIVO)).toBeVisible();
  await foto(ana, info, "24-ana-rechazada");
  await dueno.goto("/admin/avisos");
  await expect(aviso).toHaveCount(0);
  await foto(dueno, info, "25-aviso-revisado");

  for (const [ruta, nombre] of [["/futbolero", "26-ana-inicio"], ["/futbolero/avisos", "27-ana-avisos"], ["/futbolero/reservas", "28-ana-reservas"]]) {
    await ana.goto(ruta);
    await foto(ana, info, nombre);
  }
  expect(errores).toEqual([]);
});
