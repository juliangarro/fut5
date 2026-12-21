// TEMPORAL (rama de prueba, no se mergea): recorrido de usabilidad con
// capturas de cada pantalla, sobre la base LOCAL sembrada con
// scripts/staging/seed.sql. Cada paso guarda una captura y los errores de
// consola; un paso que falla queda anotado y el recorrido sigue.
import { test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { admin, E2E_PASSWORD } from "../e2e/helpers/db";
import { comprobanteDePrueba } from "../e2e/helpers/fixtures";

const CUENTAS = {
  dueno: { id: "5ea90000-0000-4000-8000-000000000001", email: "dueno@staging.test" },
  ana: { id: "5ea90000-0000-4000-8000-000000000002", email: "ana@staging.test" },
  beto: { id: "5ea90000-0000-4000-8000-000000000003", email: "beto@staging.test" },
  caro: { id: "5ea90000-0000-4000-8000-000000000004", email: "caro@staging.test" },
};
const CANCHA_NORTE = "5ea90000-0000-4000-8000-0000000000c1";
const EQUIPO = "5ea90000-0000-4000-8000-0000000000e1";

type Registro = { paso: string; url?: string; error?: string; consola: string[] };

function recorrido(nombreProyecto: string) {
  const dir = path.join("e2e-recorrido", "capturas", nombreProyecto);
  fs.mkdirSync(dir, { recursive: true });
  const registros: Registro[] = [];
  let n = 0;
  async function paso(page: Page, nombre: string, accion: () => Promise<void>) {
    const consola: string[] = [];
    const alConsola = (m: { type(): string; text(): string }) => {
      if (m.type() === "error" || m.type() === "warning") consola.push(`${m.type()}: ${m.text()}`.slice(0, 1500));
    };
    const alError = (e: Error) => consola.push(`pageerror: ${e.message}`.slice(0, 1500));
    page.on("console", alConsola);
    page.on("pageerror", alError);
    const r: Registro = { paso: nombre, consola };
    try {
      await accion();
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(400);
    } catch (e) {
      r.error = String(e instanceof Error ? e.message : e).slice(0, 500);
    }
    r.url = page.url();
    n += 1;
    await page
      .screenshot({ path: path.join(dir, `${String(n).padStart(2, "0")}-${nombre}.png`), fullPage: true })
      .catch(() => {});
    page.off("console", alConsola);
    page.off("pageerror", alError);
    registros.push(r);
  }
  function guardar() {
    fs.writeFileSync(path.join(dir, "registro.json"), JSON.stringify(registros, null, 2));
  }
  return { paso, guardar };
}

async function entrar(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/(futbolero|admin)(\/|$)/, { timeout: 15000 });
}

test.beforeAll(async () => {
  for (const c of Object.values(CUENTAS)) {
    await admin.auth.admin.updateUserById(c.id, { password: E2E_PASSWORD });
  }
});

test("recorrido completo", async ({ page }, info) => {
  test.setTimeout(900_000);
  page.setDefaultTimeout(15_000);
  const { paso, guardar } = recorrido(info.project.name);
  try {
    // Visitante
    await paso(page, "inicio", () => page.goto("/").then(() => {}));
    await paso(page, "registro", () => page.goto("/register").then(() => {}));
    await paso(page, "registro-sin-terminos", async () => {
      await page.getByLabel("Nombre").fill(`<b>Prueba</b> Ñandú "O'Brien"`);
      await page.getByLabel("Correo").fill(`qa-${Date.now()}@example.com`);
      await page.getByLabel("Contraseña").fill(E2E_PASSWORD);
      await page.getByRole("button", { name: "Crear cuenta" }).click();
    });
    await paso(page, "recuperar", () => page.goto("/recuperar").then(() => {}));
    await paso(page, "recuperar-enviado", async () => {
      await page.getByLabel(/correo/i).fill("ana@staging.test");
      await page.getByRole("button").filter({ hasText: /enviar|recuperar|link|enlace/i }).first().click();
    });
    await paso(page, "terminos", () => page.goto("/legal/terminos").then(() => {}));
    await paso(page, "privacidad", () => page.goto("/legal/privacidad").then(() => {}));
    await paso(page, "404", () => page.goto("/no-existe").then(() => {}));

    // Caro: solicitud de amistad enviada a Ana
    await paso(page, "caro-amigos", async () => {
      await entrar(page, CUENTAS.caro.email);
      await page.goto("/futbolero/amigos");
    });

    // Ana: jugadora
    await paso(page, "ana-buscar", async () => {
      await entrar(page, CUENTAS.ana.email);
      await page.goto("/futbolero/canchas");
    });
    await paso(page, "ana-buscar-filtros", async () => {
      await page.getByRole("button", { name: "En la noche" }).click();
      await page.getByRole("button", { name: "Techada" }).click();
    });
    await paso(page, "ana-buscar-sin-resultados", async () => {
      await page.goto("/futbolero/canchas");
      await page.getByPlaceholder(/Buscá por cancha/).fill("zzzz-no-existe");
    });
    await paso(page, "ana-detalle-cancha", () => page.goto(`/futbolero/canchas/${CANCHA_NORTE}`).then(() => {}));
    await paso(page, "ana-politica-cancelacion", async () => {
      await page.getByText("Ver política de cancelación").click();
    });
    await paso(page, "ana-pago", async () => {
      await page.getByRole("tab", { name: /mié|jue|vie/ }).first().click();
      await page.locator("button:not([disabled])", { hasText: /^2[01]:00/ }).first().click();
      await page.getByRole("button", { name: "Continuar" }).click();
      await page.getByText("Pagá por SINPE Móvil").waitFor({ timeout: 15000 });
    });
    await paso(page, "ana-pago-cerrar", async () => {
      await page.getByRole("button", { name: "Cerrar" }).click();
      await page.waitForURL(new RegExp(`/futbolero/canchas/${CANCHA_NORTE}$`));
    });
    await paso(page, "ana-comprobante", async () => {
      await page.getByRole("tab", { name: /mié|jue|vie/ }).first().click();
      await page.locator("button:not([disabled])", { hasText: /^2[01]:00/ }).first().click();
      await page.getByRole("button", { name: "Continuar" }).click();
      await page.getByRole("button", { name: "Ya pagué, adjuntar comprobante" }).click();
      await page.getByText("Adjuntá tu comprobante").waitFor({ timeout: 15000 });
    });
    await paso(page, "ana-comprobante-cerrar", async () => {
      await page.getByRole("button", { name: "Cerrar" }).click();
      await page.waitForURL(/\/futbolero\/reservas\/.+/);
    });
    await paso(page, "ana-reserva-creada-cobro-grupal", async () => {
      const boton = page.getByRole("button", { name: /amigos|dividir|grupal/i }).first();
      if (await boton.isVisible().catch(() => false)) await boton.click();
    });
    await paso(page, "ana-subir-comprobante", async () => {
      const input = page.locator('input[type="file"]').first();
      await input.setInputFiles(comprobanteDePrueba());
      await page.getByRole("button", { name: "Enviar comprobante" }).click();
      await page.getByText("En revisión").first().waitFor({ timeout: 15000 });
    });
    await paso(page, "ana-mis-reservas", () => page.goto("/futbolero/reservas").then(() => {}));
    await paso(page, "ana-mis-reservas-pasadas", async () => {
      await page.getByRole("tab", { name: "Pasadas" }).click();
    });
    await paso(page, "ana-reserva-pasada", async () => {
      await page.getByRole("tabpanel").getByRole("link").first().click();
      await page.waitForURL(/\/futbolero\/reservas\/.+/);
    });
    await paso(page, "ana-amigos", () => page.goto("/futbolero/amigos").then(() => {}));
    await paso(page, "ana-equipos", () => page.goto("/futbolero/equipos").then(() => {}));
    await paso(page, "ana-equipo-detalle", () => page.goto(`/futbolero/equipos/${EQUIPO}`).then(() => {}));
    await paso(page, "ana-jugador-beto", () => page.goto(`/futbolero/jugadores/${CUENTAS.beto.id}`).then(() => {}));
    await paso(page, "ana-avisos", () => page.goto("/futbolero/avisos").then(() => {}));
    await paso(page, "ana-perfil", () => page.goto("/futbolero/perfil").then(() => {}));

    // Dueño
    await paso(page, "dueno-panel", async () => {
      await entrar(page, CUENTAS.dueno.email);
      await page.goto("/admin");
    });
    await paso(page, "dueno-validaciones", () => page.goto("/admin/validaciones").then(() => {}));
    await paso(page, "dueno-aprobar", async () => {
      await page.getByRole("button", { name: /Aprobar|Confirmar/ }).first().click();
      await page.waitForTimeout(1500);
    });
    await paso(page, "dueno-reservas", () => page.goto("/admin/reservas").then(() => {}));
    await paso(page, "dueno-reservas-pasadas", () => page.goto("/admin/reservas?rango=pasados").then(() => {}));
    await paso(page, "dueno-reserva-manual", () => page.goto("/admin/reservas/nueva").then(() => {}));
    await paso(page, "dueno-horarios", () => page.goto(`/admin/canchas/${CANCHA_NORTE}/slots/nueva`).then(() => {}));
    await paso(page, "dueno-horario-suelto", async () => {
      await page.getByText("Agregar un horario suelto").click();
    });
    await paso(page, "dueno-canchas", () => page.goto("/admin/canchas").then(() => {}));
    await paso(page, "dueno-cancha-info", () => page.goto(`/admin/canchas/${CANCHA_NORTE}/info`).then(() => {}));
    await paso(page, "dueno-nueva-cancha", () => page.goto("/admin/canchas/nueva").then(() => {}));
    await paso(page, "dueno-insights", () => page.goto("/admin/insights").then(() => {}));
    await paso(page, "dueno-clientes", () => page.goto("/admin/clientes").then(() => {}));
    await paso(page, "dueno-cliente-ana", () => page.goto(`/admin/clientes/${CUENTAS.ana.id}`).then(() => {}));
    await paso(page, "dueno-resenas", () => page.goto("/admin/resenas").then(() => {}));
    await paso(page, "dueno-perfil", () => page.goto("/admin/perfil").then(() => {}));
    await paso(page, "dueno-avisos", () => page.goto("/admin/avisos").then(() => {}));
    await paso(page, "dueno-mas", () => page.goto("/admin/mas").then(() => {}));
  } finally {
    guardar();
  }
});
