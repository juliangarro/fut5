# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: dueno-y-jugadora.spec.ts >> un pago de punta a punta: Ana paga, el dueño rechaza, Ana lee el motivo
- Location: e2e-staging/dueno-y-jugadora.spec.ts:132:5

# Error details

```
TimeoutError: locator.fill: Timeout 15000ms exceeded.
Call log:
  - waiting for locator('input[type="password"]')

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - link "Skip to content":
    - /url: "#geist-skip-nav"
  - generic [ref=e3]:
    - banner [ref=e4]:
      - link "Vercel logo":
        - /url: /home
        - button [ref=e5] [cursor=pointer]:
          - img "Vercel Logo" [ref=e6]
      - navigation [ref=e8]:
        - navigation [ref=e9]:
          - link [ref=e10] [cursor=pointer]:
            - /url: /signup?next=%2Fsso-api%3Furl%3Dhttps%253A%252F%252Fdale-cancha-staging.vercel.app%252Flogin%26nonce%3D9f5d88ed821613f45249a7cb06c2e718b0b942b4242f5fed13c9eb57531072ff
            - paragraph [ref=e12]: Sign Up
    - main [ref=e13]:
      - generic [ref=e15]:
        - heading "Log in to Vercel" [level=1] [ref=e18]
        - generic [ref=e19]:
          - generic [ref=e20]:
            - textbox "Email Address" [active] [ref=e23]: ana@staging.test
            - button "Continue with Email" [ref=e26] [cursor=pointer]
          - generic [ref=e29]:
            - button "Continue with Google" [ref=e30] [cursor=pointer]
            - button "Continue with GitHub" [ref=e35] [cursor=pointer]
            - button "Continue with Claude" [ref=e40] [cursor=pointer]
            - button "Continue with SAML SSO" [ref=e46] [cursor=pointer]
            - button "Continue with Passkey" [ref=e51] [cursor=pointer]
            - button "Show other options" [ref=e56] [cursor=pointer]
        - paragraph [ref=e59]:
          - text: Don't have an account?
          - link "Sign Up" [ref=e60] [cursor=pointer]:
            - /url: /signup?email=ana%40staging.test&next=%2Fsso-api%3Furl%3Dhttps%253A%252F%252Fdale-cancha-staging.vercel.app%252Flogin%26nonce%3D9f5d88ed821613f45249a7cb06c2e718b0b942b4242f5fed13c9eb57531072ff
      - generic [ref=e63]:
        - link "Terms" [ref=e64] [cursor=pointer]:
          - /url: /legal/terms
        - link "Privacy Policy" [ref=e65] [cursor=pointer]:
          - /url: /legal/privacy-notice
  - alert [ref=e66]
```

# Test source

```ts
  1   | // El dueño y una jugadora usan staging de verdad, en teléfono y escritorio:
  2   | // agenda, horario semanal, ficha, y un pago de punta a punta (Ana reserva y
  3   | // manda el comprobante, el dueño lo rechaza, Ana lee el motivo). Todo lo que
  4   | // crea lo deshace: la hora queda libre y el horario agregado se borra.
  5   | import fs from "node:fs";
  6   | import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
  7   | import { comprobanteDePrueba } from "../e2e/helpers/fixtures";
  8   | 
  9   | const CLAVE = fs.readFileSync("scripts/staging/README.md", "utf8").match(/contraseña `([^`]+)`/)![1];
  10  | const NORTE = "5ea90000-0000-4000-8000-0000000000c1";
  11  | const NOMBRE = `<b>QA</b> Ñandú & "José"`;
  12  | const MOTIVO = `Prueba: no me llegó <i>nada</i> & "gracias"`;
  13  | 
  14  | async function entrar(browser: Browser, info: TestInfo, correo: string, errores: string[]) {
  15  |   const { viewport, isMobile, hasTouch, locale, timezoneId, baseURL } = info.project.use;
  16  |   const page = await (await browser.newContext({ viewport, isMobile, hasTouch, locale, timezoneId, baseURL })).newPage();
  17  |   page.setDefaultTimeout(15_000);
  18  |   page.on("pageerror", (e) => errores.push(`${new URL(page.url()).pathname}: ${e.message.slice(0, 200)}`));
  19  |   page.on("console", (m) => m.type() === "error" && errores.push(`${new URL(page.url()).pathname}: ${m.text().slice(0, 200)}`));
  20  |   page.on("response", (r) => r.status() >= 500 && errores.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`));
  21  |   await page.goto("/login");
  22  |   await page.locator('input[type="email"]').fill(`${correo}@staging.test`);
> 23  |   await page.locator('input[type="password"]').fill(CLAVE);
      |                                                ^ TimeoutError: locator.fill: Timeout 15000ms exceeded.
  24  |   await page.locator('button[type="submit"]').click();
  25  |   await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  26  |   return page;
  27  | }
  28  | 
  29  | /** Captura en test-results/staging/<proyecto>/ y, de paso, que nada se salga de la pantalla. */
  30  | async function foto(page: Page, info: TestInfo, nombre: string) {
  31  |   await page.waitForFunction(() => !document.querySelector('[data-slot="skeleton"]')).catch(() => {});
  32  |   await page.waitForTimeout(500);
  33  |   const m = await page.evaluate(() => ({
  34  |     sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  35  |     alto: document.documentElement.scrollHeight,
  36  |     palabras: (document.querySelector("main") ?? document.body).innerText.split(/\s+/).length,
  37  |     controles: document.querySelectorAll("main a, main button, main input, main select").length,
  38  |   }));
  39  |   console.log(`MEDIDA ${info.project.name} ${nombre} palabras=${m.palabras} alto=${m.alto} controles=${m.controles}`);
  40  |   expect(m.sobra, `${nombre} se sale de la pantalla`).toBeLessThanOrEqual(0);
  41  |   await page.screenshot({ path: `test-results/staging/${info.project.name}/${nombre}.jpg`, type: "jpeg", quality: 70 });
  42  | }
  43  | 
  44  | test.beforeAll(({}, info) => {
  45  |   expect(info.project.use.baseURL, "solo contra staging").toMatch(/staging/);
  46  | });
  47  | 
  48  | test("dueño: inicio, agenda, canchas y negocio", async ({ browser }, info) => {
  49  |   const errores: string[] = [];
  50  |   const p = await entrar(browser, info, "dueno", errores);
  51  |   await p.goto("/admin");
  52  |   await expect(p.getByRole("heading", { name: "Hoy juegan" })).toBeVisible();
  53  |   await foto(p, info, "01-inicio");
  54  | 
  55  |   // Anotar y cancelar, con un nombre que rompería la página si no se escapara.
  56  |   await p.goto(`/admin/agenda?cancha=${NORTE}`);
  57  |   await foto(p, info, "02-agenda-hoy");
  58  |   const libre = p.locator("main button", { hasText: "Libre" }).first();
  59  |   const dias = p.getByRole("group", { name: "Día" }).getByRole("button");
  60  |   for (let i = 3; i < 8; i++) {
  61  |     await dias.nth(i).click();
  62  |     await p.waitForTimeout(300);
  63  |     if (await libre.count()) break;
  64  |   }
  65  |   await libre.click();
  66  |   await foto(p, info, "03-hora");
  67  |   await p.getByRole("button", { name: "Anotar reserva" }).click();
  68  |   await p.getByLabel("Nombre").fill(NOMBRE);
  69  |   await p.getByRole("button", { name: "Guardar reserva" }).click();
  70  |   const anotada = p.locator("main button", { hasText: "Ñandú" });
  71  |   await expect(anotada).toBeVisible();
  72  |   await expect(anotada).toContainText(NOMBRE);
  73  |   await foto(p, info, "04-anotada");
  74  |   await anotada.click();
  75  |   await p.getByRole("button", { name: "Cancelar reserva" }).click();
  76  |   await p.getByRole("button", { name: "Sí, cancelarla" }).click();
  77  |   await expect(anotada).toHaveCount(0);
  78  | 
  79  |   // Bloquear y deshacer.
  80  |   const bloqueadas = await p.locator("main button", { hasText: "Bloqueado" }).count();
  81  |   await libre.click();
  82  |   await p.getByRole("button", { name: "Bloquear", exact: true }).click();
  83  |   await expect(p.locator("main button", { hasText: "Bloqueado" })).toHaveCount(bloqueadas + 1);
  84  |   await p.getByRole("button", { name: "Deshacer" }).last().click();
  85  |   await expect(p.locator("main button", { hasText: "Bloqueado" })).toHaveCount(bloqueadas);
  86  | 
  87  |   // Horario semanal: agregar y borrar. Las 05:00 no chocan con nada.
  88  |   await p.goto(`/admin/canchas/${NORTE}`);
  89  |   await foto(p, info, "05-ficha");
  90  |   await p.getByRole("button", { name: "Agregar horario" }).click();
  91  |   await p.locator("label:has(input[name=dias])").nth(2).click();
  92  |   await p.getByLabel("Desde").selectOption("05:00");
  93  |   await p.getByLabel("Hasta").selectOption("06:00");
  94  |   await p.getByLabel("Precio (₡)").fill("9000");
  95  |   await foto(p, info, "06-agregar-horario");
  96  |   await p.getByRole("button", { name: "Guardar horario" }).click();
  97  |   const regla = p.locator("li", { hasText: "05:00 a 06:00" });
  98  |   await expect(regla).toBeVisible();
  99  |   await regla.getByRole("button").click();
  100 |   await p.getByRole("button", { name: "Sí, borrarlo" }).click();
  101 |   await expect(regla).toHaveCount(0);
  102 | 
  103 |   // Un SINPE mal escrito no se guarda; volver a guardar el mismo, sí.
  104 |   await p.getByRole("link", { name: /Número SINPE/ }).click();
  105 |   const sinpe = p.locator("#numero_sinpe");
  106 |   const anterior = await sinpe.inputValue();
  107 |   await sinpe.fill("123");
  108 |   await p.getByRole("button", { name: "Guardar" }).click();
  109 |   await expect(p.getByText("celular de 8 dígitos")).toBeVisible();
  110 |   await sinpe.fill(anterior);
  111 |   await p.getByRole("button", { name: "Guardar" }).click();
  112 |   await expect(p.getByText("Cambios guardados.")).toBeVisible();
  113 | 
  114 |   for (const [ruta, nombre] of [
  115 |     ["/admin/mas", "07-mas"],
  116 |     ["/admin/canchas", "08-canchas"],
  117 |     ["/admin/reservas", "09-todas-las-reservas"],
  118 |     ["/admin/insights", "10-negocio"],
  119 |     ["/admin/avisos", "11-avisos"],
  120 |     ["/admin/clientes", "12-clientes"],
  121 |     ["/admin/resenas", "13-resenas"],
  122 |     ["/admin/perfil", "14-mi-negocio"],
  123 |   ]) {
```