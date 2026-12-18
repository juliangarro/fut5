import type { Page } from "@playwright/test";
import { E2E_PASSWORD, admin } from "./db";

// Login real con correo y contraseña (odd/tasks/fase-1-2.md S1). Si la
// cuenta no existe todavía (specs que entran con un correo nuevo), se crea
// con la contraseña de E2E antes de abrir el formulario.
export async function loginComo(page: Page, email: string, rol: "futbolero" | "admin_cancha") {
  const { error } = await admin.auth.admin.createUser({
    email,
    password: E2E_PASSWORD,
    email_confirm: true,
    user_metadata: { rol },
  });
  if (error && !/already/i.test(error.message)) throw error;

  await page.goto("/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  // "/futbolero" redirige del lado del servidor a "/futbolero/canchas"
  // (y "/admin" probablemente a una subruta similar) — el glob "**/futbolero"
  // nunca matchea porque la URL final no termina ahí.
  await page.waitForURL(rol === "futbolero" ? /\/futbolero(\/|$)/ : /\/admin(\/|$)/);
}
