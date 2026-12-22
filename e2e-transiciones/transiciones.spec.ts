// Mide cómo se siente cada paso entre pantallas, en teléfono:
//   - respuesta: desde el toque hasta que la pantalla cambia (aparece el
//     destino o su esqueleto de carga). Es lo que decide si la app "se
//     siente" rápida.
//   - contenido: desde el toque hasta que el destino terminó de cargar.
//   - saltos: suma de los desplazamientos de diseño (layout shift) del paso.
//   - animado: si el paso corrió una View Transition del navegador.
// A cada respuesta del servidor (RSC) se le suman 400 ms, para parecerse a
// un teléfono en Costa Rica hablando con Vercel y Supabase. Sin eso, la base
// local responde en milisegundos y ninguna espera se nota.
// Deja test-results/transiciones/medidas.json y un video por recorrido.
import { expect, test, type Locator, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { loginComo } from "../e2e/helpers/auth";
import { admin, fechaEnDias, limpiar, sembrarReservaPendiente } from "../e2e/helpers/db";

const LATENCIA_MS = 400;

type Paso = { nombre: string; tocar: (page: Page) => Locator; destino: RegExp };
type Medida = { recorrido: string; paso: string; respuestaMs: number; contenidoMs: number; saltos: number; animado: boolean };

const medidas: Medida[] = [];

async function preparar(page: Page) {
  await page.route("**/*", async (route) => {
    if (route.request().headers()["rsc"] === "1") await new Promise((r) => setTimeout(r, LATENCIA_MS));
    await route.continue();
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __saltos: number; __transiciones: number };
    w.__saltos = 0;
    w.__transiciones = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as unknown as { value: number }[]) w.__saltos += e.value;
    }).observe({ type: "layout-shift", buffered: true });
    const original = document.startViewTransition?.bind(document);
    if (original) {
      document.startViewTransition = ((arg: Parameters<typeof original>[0]) => {
        w.__transiciones += 1;
        return original(arg);
      }) as typeof document.startViewTransition;
    }
  });
}

const barra = (page: Page, href: string) => page.locator(`nav[aria-label="Navegación principal"] a[href="${href}"]`);
const volver = (page: Page) => page.locator('a[aria-label^="Volver"]').first();

async function medir(page: Page, recorrido: string, paso: Paso) {
  // Que el prefetch de los enlaces visibles tenga su oportunidad, como cuando
  // una persona mira la pantalla antes de tocar.
  await page.waitForTimeout(1200);
  const objetivo = paso.tocar(page);
  await expect(objetivo).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { __saltos: number; __transiciones: number };
    w.__saltos = 0;
    w.__transiciones = 0;
  });
  const t0 = Date.now();
  await objetivo.click();

  // Respuesta: cambió la URL y la pantalla vieja ya no está.
  await page.waitForFunction(
    (fuente) => new RegExp(fuente).test(location.pathname),
    paso.destino.source,
    { polling: 16, timeout: 30_000 }
  );
  const respuestaMs = Date.now() - t0;

  // Contenido: sin esqueletos a la vista y con texto real en pantalla.
  await page.waitForFunction(
    () => !document.querySelector('[data-slot="skeleton"]') && (document.querySelector("main")?.innerText.trim().length ?? 0) > 20,
    undefined,
    { polling: 16, timeout: 30_000 }
  );
  const contenidoMs = Date.now() - t0;
  await page.waitForTimeout(500);
  const { saltos, transiciones } = await page.evaluate(() => {
    const w = window as unknown as { __saltos: number; __transiciones: number };
    return { saltos: w.__saltos, transiciones: w.__transiciones };
  });
  medidas.push({ recorrido, paso: paso.nombre, respuestaMs, contenidoMs, saltos: Number(saltos.toFixed(3)), animado: transiciones > 0 });
}

test.describe("transiciones en teléfono", () => {
  let datos: Awaited<ReturnType<typeof sembrarReservaPendiente>>;

  test.beforeAll(async () => {
    datos = await sembrarReservaPendiente();
    // Buscar solo lista canchas con horas libres, y la sembrada tiene su única hora retenida.
    const { error } = await admin
      .from("slots")
      .insert({ cancha_id: datos.canchaId, fecha: fechaEnDias(1), hora_inicio: "20:00", hora_fin: "21:00", precio: 10000, estado: "disponible" });
    if (error) throw error;
  });
  test.afterAll(async () => {
    await limpiar({ canchaId: datos.canchaId, adminId: datos.adminId, futboleroId: datos.futboleroId });
    const salida = path.join("test-results", "transiciones", "medidas.json");
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    fs.writeFileSync(salida, JSON.stringify(medidas, null, 2));
    const filas = medidas.map(
      (m) => `| ${m.recorrido} | ${m.paso} | ${m.respuestaMs} | ${m.contenidoMs} | ${m.saltos} | ${m.animado ? "sí" : "no"} |`
    );
    const tabla = ["| Recorrido | Paso | Respuesta (ms) | Contenido (ms) | Saltos (CLS) | Animado |", "|---|---|---|---|---|---|", ...filas].join("\n");
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n## Transiciones (latencia simulada ${LATENCIA_MS} ms)\n\n${tabla}\n`);
    console.log(tabla);
  });

  test("futbolero", async ({ page }) => {
    await preparar(page);
    await loginComo(page, datos.futboleroEmail, "futbolero");
    await page.goto(`/futbolero/canchas?dia=${fechaEnDias(1)}`);
    await page.waitForLoadState("networkidle");
    const pasos: Paso[] = [
      { nombre: "Buscar → detalle de cancha", tocar: (p) => p.locator(`a[href^="/futbolero/canchas/${datos.canchaId}?"]`).first(), destino: new RegExp(`/futbolero/canchas/${datos.canchaId}$`) },
      { nombre: "Detalle → volver a Buscar", tocar: volver, destino: /\/futbolero\/canchas$/ },
      { nombre: "Buscar → Mis reservas (barra)", tocar: (p) => barra(p, "/futbolero/reservas"), destino: /\/futbolero\/reservas$/ },
      { nombre: "Mis reservas → detalle de reserva", tocar: (p) => p.locator(`a[href="/futbolero/reservas/${datos.reservaId}"]`).first(), destino: new RegExp(`/futbolero/reservas/${datos.reservaId}$`) },
      { nombre: "Detalle de reserva → atrás", tocar: (p) => p.locator('main a[href="/futbolero/reservas"]').first(), destino: /\/futbolero\/reservas$/ },
      { nombre: "Mis reservas → Perfil (barra)", tocar: (p) => barra(p, "/futbolero/perfil"), destino: /\/futbolero\/perfil$/ },
      { nombre: "Perfil → Avisos (barra)", tocar: (p) => barra(p, "/futbolero/avisos"), destino: /\/futbolero\/avisos$/ },
      { nombre: "Avisos → Buscar (barra)", tocar: (p) => barra(p, "/futbolero/canchas"), destino: /\/futbolero\/canchas$/ },
    ];
    for (const paso of pasos) await medir(page, "Jugador", paso);
  });

  test("dueño", async ({ page }) => {
    await preparar(page);
    await loginComo(page, datos.adminEmail, "admin_cancha");
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");
    const pasos: Paso[] = [
      { nombre: "Inicio → Pagos (barra)", tocar: (p) => barra(p, "/admin/validaciones"), destino: /\/admin\/validaciones$/ },
      { nombre: "Pagos → Agenda (barra)", tocar: (p) => barra(p, "/admin/agenda"), destino: /\/admin\/agenda$/ },
      { nombre: "Agenda → Más (barra)", tocar: (p) => barra(p, "/admin/mas"), destino: /\/admin\/mas$/ },
      { nombre: "Más → Clientes", tocar: (p) => p.locator('main a[href="/admin/clientes"]').first(), destino: /\/admin\/clientes$/ },
      { nombre: "Clientes → Más (barra)", tocar: (p) => barra(p, "/admin/mas"), destino: /\/admin\/mas$/ },
      { nombre: "Más → Canchas", tocar: (p) => p.locator('main a[href="/admin/canchas"]').first(), destino: /\/admin\/canchas$/ },
      { nombre: "Canchas → Inicio (barra)", tocar: (p) => barra(p, "/admin"), destino: /\/admin$/ },
    ];
    for (const paso of pasos) await medir(page, "Dueño", paso);
  });
});
