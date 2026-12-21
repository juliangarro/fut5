// TEMPORAL: imprime el error de hidratación completo de /admin/insights.
import { test } from "@playwright/test";
import { admin, E2E_PASSWORD } from "../e2e/helpers/db";

test("insights: error de hidratación completo", async ({ page }) => {
  await admin.auth.admin.updateUserById("5ea90000-0000-4000-8000-000000000001", { password: E2E_PASSWORD });
  const mensajes: string[] = [];
  page.on("console", (m) => mensajes.push(`[${m.type()}] ${m.text()}`));
  page.on("pageerror", (e) => mensajes.push(`[pageerror] ${e.message}\n${e.stack ?? ""}`));
  await page.goto("/login");
  await page.getByLabel("Correo").fill("dueno@staging.test");
  await page.getByLabel("Contraseña").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/admin/);
  for (const url of ["/admin/insights", "/admin/insights?periodo=7", "/admin/insights?periodo=90"]) {
    mensajes.push(`===== ${url}`);
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
  }
  console.log("MENSAJES-INICIO\n" + mensajes.join("\n") + "\nMENSAJES-FIN");
});
