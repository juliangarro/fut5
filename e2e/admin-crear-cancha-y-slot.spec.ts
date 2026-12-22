import { test, expect } from "@playwright/test";
import { admin as adminDb, limpiar, fechaEnDias } from "./helpers/db";
import { loginComo } from "./helpers/auth";

// UAT B2/B4/B8 (ver UAT-JOURNEYS.md): admin nuevo (sin canchas todavía)
// crea su primera cancha, le carga el horario semanal, lo ve en la Agenda
// y sale por el menú "Más".
test.describe("Admin: crear cancha, crear horario, logout", () => {
  const email = `e2e-admin-crea-${Date.now()}@example.com`;
  let canchaId: string | undefined;
  let adminId: string | undefined;

  test.afterAll(async () => {
    await limpiar({ canchaId, adminId });
  });

  test("crear cancha -> crear horario -> aparece publicado -> salir", async ({ page }) => {
    await loginComo(page, email, "admin_cancha");

    const nombreCancha = `Cancha UAT ${Date.now()}`;
    await page.goto("/admin/canchas/nueva");
    await page.getByLabel("Nombre").fill(nombreCancha);
    await page.getByLabel("Número SINPE Móvil (para recibir pagos)").fill("8888-1234");
    await page.getByRole("button", { name: "Crear cancha" }).click();

    await page.waitForURL(/\/admin\/canchas(\/|$)/);
    // Scoped a heading: el nombre de la cancha también aparece en el
    // anuncio de accesibilidad de Next.js (role="alert"), que duplicaba el
    // match en modo "strict" de Playwright.
    await expect(page.getByRole("heading", { name: nombreCancha })).toBeVisible();

    // Resolver el id para la limpieza posterior sin acoplar el test a la
    // redirección exacta (puede llevar a /admin o a /admin/canchas).
    const { data: cancha } = await adminDb
      .from("canchas")
      .select("id, admin_id")
      .eq("nombre", nombreCancha)
      .single();
    canchaId = cancha?.id;
    adminId = cancha?.admin_id;

    // Crear la cancha lleva a su ficha, donde se carga el horario semanal.
    await page.getByRole("button", { name: "Agregar horario" }).click();
    for (const dia of ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"])
      await page.getByRole("checkbox", { name: dia }).check({ force: true });
    await page.getByLabel("Precio (₡)").fill("12000");
    await page.getByRole("button", { name: "Guardar horario" }).click();
    await expect(page.getByText("Todos los días")).toBeVisible();

    // Las horas ya están en la agenda, y se puede sumar una suelta.
    await page.goto(`/admin/agenda?dia=${fechaEnDias(1)}`);
    await expect(page.getByRole("button", { name: /6:00\s*p\.m\.\s*Libre/ })).toBeVisible();
    await page.getByRole("button", { name: "Agregar una hora este día" }).click();
    await page.getByLabel("Empieza").selectOption("10:00");
    await page.getByRole("button", { name: "Agregar hora", exact: true }).click();
    await expect(page.getByRole("button", { name: /10:00\s*a\.m\.\s*Libre/ })).toBeVisible();

    // Menú "Más" -> salir.
    await page.goto("/admin/mas");
    await page.getByRole("main").getByRole("link", { name: "Canchas y horario semanal" }).click();
    await page.waitForURL(/\/admin\/canchas(\/|$)/);
    await page.goto("/admin/mas");
    await page.getByRole("main").getByRole("button", { name: "Cerrar sesión" }).click();
    await page.waitForURL(/\/login/);
  });
});
