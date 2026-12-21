// Recorrido completo como usuario real, en teléfono y en computadora, con
// los datos de scripts/staging/seed.sql cargados en la base LOCAL (mismas
// cuentas ficticias que staging). Navega tocando enlaces, como una persona,
// y en cada pantalla:
//   - guarda una captura (test-results/recorrido/<proyecto>/),
//   - anota errores de consola o de página, respuestas 5xx,
//   - texto roto (&amp;, \u00e9, undefined, NaN, [object Object]),
//   - contenido más ancho que la pantalla.
// Los hallazgos quedan en test-results/recorrido/<proyecto>/hallazgos.json.
// No confirma pagos ni cambia datos: solo mira.
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { admin, fechaEnDias } from "../e2e/helpers/db";

const CLAVE_STAGING = "Staging-2026!"; // cuentas ficticias de scripts/staging/seed.sql
const NORTE = "5ea90000-0000-4000-8000-0000000000c1";
const ANA = "5ea90000-0000-4000-8000-000000000002";

type Hallazgo = { pantalla: string; tipo: string; detalle: string };

function carpeta(info: TestInfo) {
  const dir = path.join("test-results", "recorrido", info.project.name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function vigilar(page: Page, hallazgos: Hallazgo[], actual: { pantalla: string }) {
  page.on("console", (m) => {
    if (m.type() === "error") hallazgos.push({ pantalla: actual.pantalla, tipo: "consola", detalle: m.text().slice(0, 300) });
  });
  page.on("pageerror", (e) => hallazgos.push({ pantalla: actual.pantalla, tipo: "error de página", detalle: e.message.slice(0, 300) }));
  page.on("response", (r) => {
    if (r.status() >= 500) hallazgos.push({ pantalla: actual.pantalla, tipo: "HTTP " + r.status(), detalle: r.url() });
  });
}

async function asentar(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  // Una captura de página completa cambia el tamaño de la ventana; si una
  // View Transition sigue corriendo, el navegador la aborta y lo reporta como
  // error. Se espera a que termine para no anotar un error que no es de la app.
  await page
    .waitForFunction(() => !(document as unknown as { activeViewTransition?: unknown }).activeViewTransition, undefined, { timeout: 5_000 })
    .catch(() => {});
  await page
    .waitForFunction(() => !document.querySelector('[data-slot="skeleton"]'), undefined, { timeout: 15_000 })
    .catch(() => {});
  await page.waitForTimeout(400);
}

async function revisar(page: Page, info: TestInfo, hallazgos: Hallazgo[], n: number, pantalla: string) {
  await asentar(page);
  const { roto, cortados, ancho, ventana } = await page.evaluate(() => {
    const texto = document.body.innerText;
    const patrones = [/&amp;|&lt;|&gt;|&quot;|&#\d+;/, /\\u[0-9a-f]{4}/i, /\bundefined\b/, /\bNaN\b/, /\[object Object\]/];
    const roto = patrones.flatMap((p) => {
      const m = texto.match(p);
      return m ? [texto.slice(Math.max(0, (m.index ?? 0) - 40), (m.index ?? 0) + 40).replace(/\s+/g, " ")] : [];
    });
    // Texto cortado con "…": elementos con ellipsis cuyo contenido no entra,
    // y selectores nativos cuyo texto elegido no cabe (la flecha ocupa ~36 px).
    const cortados: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("main *, header *"))) {
      const estilo = getComputedStyle(el);
      if (estilo.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1 && el.offsetParent)
        cortados.push(el.innerText.trim().slice(0, 60));
    }
    const lienzo = document.createElement("canvas").getContext("2d")!;
    for (const sel of Array.from(document.querySelectorAll<HTMLSelectElement>("main select"))) {
      if (!sel.offsetParent) continue;
      const estilo = getComputedStyle(sel);
      lienzo.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
      const texto = sel.selectedOptions[0]?.text ?? "";
      const libre = sel.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight) - 20;
      if (lienzo.measureText(texto).width > libre) cortados.push(`selector "${texto}"`);
    }
    return { roto, cortados, ancho: document.documentElement.scrollWidth - window.innerWidth, ventana: window.innerWidth };
  });
  // En un teléfono, si algo se sale por el costado, el navegador agranda la
  // ventana para que quepa (y la pantalla se puede correr de lado).
  const esperado = page.viewportSize()?.width ?? ventana;
  if (ventana > esperado + 1) hallazgos.push({ pantalla, tipo: "desborde horizontal", detalle: `la ventana creció de ${esperado}px a ${ventana}px` });
  for (const r of roto) hallazgos.push({ pantalla, tipo: "texto roto", detalle: r });
  for (const c of cortados) hallazgos.push({ pantalla, tipo: "texto cortado", detalle: c });
  if (ancho > 1) hallazgos.push({ pantalla, tipo: "desborde horizontal", detalle: `${ancho}px más ancho que la pantalla` });
  const nombre = `${String(n).padStart(2, "0")}-${pantalla}.png`;
  await page.screenshot({ path: path.join(carpeta(info), nombre), fullPage: true });
}

/** Toca el enlace visible a `href`; si la pantalla no lo ofrece, entra directo y lo anota. */
async function tocar(page: Page, href: string, hallazgos: Hallazgo[], pantalla: string) {
  const enlace = page.locator(`a[href="${href}"]:visible`).first();
  if (await enlace.count()) {
    await enlace.click();
    await page.waitForURL((u) => u.pathname === href.split("?")[0] || u.pathname.startsWith(href.split("?")[0]), { timeout: 20_000 }).catch(() => {});
  } else {
    hallazgos.push({ pantalla, tipo: "sin enlace", detalle: `no había un enlace visible a ${href}; se entró directo` });
    await page.goto(href);
  }
}

async function entrar(page: Page, correo: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Contraseña").fill(CLAVE_STAGING);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/(futbolero|admin)(\/|$)/);
}

function guardar(info: TestInfo, rol: string, hallazgos: Hallazgo[]) {
  fs.writeFileSync(path.join(carpeta(info), `hallazgos-${rol}.json`), JSON.stringify(hallazgos, null, 2));
  const resumen = hallazgos.map((h) => `| ${info.project.name} | ${h.pantalla} | ${h.tipo} | ${h.detalle.replace(/\|/g, "/")} |`).join("\n");
  if (process.env.GITHUB_STEP_SUMMARY && hallazgos.length)
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n### Hallazgos ${rol} (${info.project.name})\n\n| Proyecto | Pantalla | Tipo | Detalle |\n|---|---|---|---|\n${resumen}\n`);
  console.log(`${rol} (${info.project.name}): ${hallazgos.length} hallazgos`);
}

test.describe("recorrido completo", () => {
  test.beforeAll(async () => {
    // Una reserva de Ana con comprobante en revisión, para que el dueño tenga algo que validar.
    const { data: slot } = await admin
      .from("slots")
      .select("id")
      .eq("cancha_id", NORTE)
      .eq("fecha", fechaEnDias(2))
      .eq("estado", "disponible")
      .order("hora_inicio")
      .limit(1)
      .single();
    if (slot) {
      await admin.from("reservas").insert({
        futbolero_id: ANA,
        slot_id: slot.id,
        estado: "pendiente_validacion",
        monto: 25000,
        comprobante_url: `${ANA}/comprobante.jpg`,
        comprobante_subido_at: new Date().toISOString(),
      });
      await admin.from("slots").update({ estado: "retenido" }).eq("id", slot.id);
    }
  });

  test("visitante", async ({ page }, info) => {
    const hallazgos: Hallazgo[] = [];
    const actual = { pantalla: "inicio" };
    vigilar(page, hallazgos, actual);
    await page.goto("/");
    await revisar(page, info, hallazgos, 1, "inicio");
    const pasos: [string, string][] = [
      ["/login", "login"],
      ["/register", "registro"],
      ["/legal/terminos", "terminos"],
    ];
    let n = 2;
    for (const [href, nombre] of pasos) {
      actual.pantalla = nombre;
      await tocar(page, href, hallazgos, nombre);
      await revisar(page, info, hallazgos, n++, nombre);
    }
    actual.pantalla = "privacidad";
    await page.goto("/legal/privacidad");
    await revisar(page, info, hallazgos, n++, "privacidad");
    actual.pantalla = "recuperar";
    await page.goto("/recuperar");
    await revisar(page, info, hallazgos, n++, "recuperar");
    guardar(info, "visitante", hallazgos);
  });

  test("jugadora (Ana)", async ({ page }, info) => {
    const hallazgos: Hallazgo[] = [];
    const actual = { pantalla: "login" };
    vigilar(page, hallazgos, actual);
    await entrar(page, "ana@staging.test");
    let n = 1;
    const ver = async (nombre: string) => {
      actual.pantalla = nombre;
      await revisar(page, info, hallazgos, n++, nombre);
    };
    const ir = async (href: string, nombre: string) => {
      actual.pantalla = nombre;
      await tocar(page, href, hallazgos, nombre);
      await ver(nombre);
    };

    await page.goto("/futbolero/canchas");
    await ver("buscar");
    await ir(`/futbolero/canchas/${NORTE}`, "cancha");
    const horario = page.locator("main button[aria-pressed]:not([disabled])").first();
    if (await horario.count()) {
      await horario.click();
      await ver("cancha-horario-elegido");
      // Es un enlace con forma de botón (role="button").
      await page.locator('a[href*="/reservar/"]').first().click();
      await page.waitForURL(/\/reservar\//);
      await ver("hoja-de-pago");
      await page.keyboard.press("Escape");
      await page.waitForURL(new RegExp(`/futbolero/canchas/${NORTE}$`));
      await ver("cancha-tras-cerrar-hoja");
    } else {
      hallazgos.push({ pantalla: "cancha", tipo: "sin horarios", detalle: "no había horarios libres para probar la hoja de pago" });
    }
    await ir("/futbolero/canchas", "volver-a-buscar");
    await ir("/futbolero/reservas", "mis-reservas");
    const reserva = page.locator('main a[href^="/futbolero/reservas/"]:visible').first();
    if (await reserva.count()) {
      actual.pantalla = "detalle-reserva";
      await reserva.click();
      await page.waitForURL(/\/futbolero\/reservas\/.+/);
      await ver("detalle-reserva");
      await ir("/futbolero/reservas", "mis-reservas-de-vuelta");
    }
    await ir("/futbolero/perfil", "perfil");
    await ir("/futbolero/amigos", "amigos");
    const amigo = page.locator('main a[href^="/futbolero/jugadores/"]:visible').first();
    if (await amigo.count()) {
      actual.pantalla = "jugador";
      await amigo.click();
      await page.waitForURL(/\/futbolero\/jugadores\/.+/);
      await ver("jugador");
      await page.locator('a[aria-label="Volver"]').first().click();
      await page.waitForURL(/\/futbolero\/amigos/);
      await ver("amigos-de-vuelta");
    }
    await ir("/futbolero/perfil", "perfil-de-vuelta");
    await ir("/futbolero/equipos", "equipos");
    const equipo = page.locator('main a[href^="/futbolero/equipos/"]:visible').first();
    if (await equipo.count()) {
      actual.pantalla = "equipo";
      await equipo.click();
      await page.waitForURL(/\/futbolero\/equipos\/.+/);
      await ver("equipo");
    }
    await page.goto("/futbolero/canchas");
    await ir("/futbolero/avisos", "avisos");
    guardar(info, "jugadora", hallazgos);
    expect(n).toBeGreaterThan(10);
  });

  test("dueño", async ({ page }, info) => {
    const hallazgos: Hallazgo[] = [];
    const actual = { pantalla: "login" };
    vigilar(page, hallazgos, actual);
    await entrar(page, "dueno@staging.test");
    let n = 1;
    const ver = async (nombre: string) => {
      actual.pantalla = nombre;
      await revisar(page, info, hallazgos, n++, nombre);
    };
    const ir = async (href: string, nombre: string) => {
      actual.pantalla = nombre;
      await tocar(page, href, hallazgos, nombre);
      await ver(nombre);
    };
    const telefono = info.project.name === "telefono";
    await page.goto("/admin");
    await ver("panel");
    await ir("/admin/validaciones", "validaciones");
    await ir("/admin/horarios", "horarios");
    if (telefono) await ir("/admin/mas", "mas");
    await ir("/admin/reservas", "reservas");
    await ir("/admin/reservas/nueva", "agregar-reserva");
    await ir("/admin/reservas", "reservas-de-vuelta");
    if (telefono) await ir("/admin/mas", "mas-de-vuelta");
    await ir("/admin/canchas", "canchas");
    await ir(`/admin/canchas/${NORTE}/info`, "info-cancha");
    // "Volver" regresa a donde se estaba (Mis canchas), no siempre al Panel.
    actual.pantalla = "info-volver";
    await page.locator('main a[aria-label="Volver"]').first().click();
    await page.waitForURL(/\/admin\/canchas$/, { timeout: 10_000 }).catch(() =>
      hallazgos.push({ pantalla: "info-volver", tipo: "volver", detalle: `desde Información volvió a ${new URL(page.url()).pathname}, no a Mis canchas` })
    );
    await ver("canchas-tras-volver");
    if (telefono) await ir("/admin/mas", "mas-otra-vez");
    await ir("/admin/clientes", "clientes");
    const cliente = page.locator('main a[href^="/admin/clientes/"]:visible').first();
    if (await cliente.count()) {
      actual.pantalla = "cliente";
      await cliente.click();
      await page.waitForURL(/\/admin\/clientes\/.+/);
      await ver("cliente");
      await ir("/admin/clientes", "clientes-de-vuelta");
    }
    if (telefono) await ir("/admin/mas", "mas-al-final");
    await ir("/admin/insights", "estadisticas");
    if (telefono) await ir("/admin/mas", "mas-resenas");
    await ir("/admin/resenas", "resenas");
    if (telefono) await ir("/admin/mas", "mas-negocio");
    await ir("/admin/perfil", "mi-negocio");
    if (telefono) await ir("/admin/mas", "mas-avisos");
    await ir("/admin/avisos", "avisos");
    await ir("/admin", "panel-de-vuelta");
    guardar(info, "dueño", hallazgos);
  });
});
