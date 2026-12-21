#!/usr/bin/env node
// Mide cuánto tarda el dueño en pasar de pantalla a pantalla en un preview
// REAL de Vercel contra fut5-staging (nunca producción), en teléfono y
// escritorio. Lo corre .github/workflows/medir-staging.yml.
//
// Entrada (variables de entorno):
//   APP_SHARE_URL  enlace temporal de Vercel del preview (pasa la protección)
//   TOKEN_HASH     acceso de un solo uso de dueno@staging.test
//                  (scripts de QA: acceso-un-uso.sql), sin contraseñas
//   SUPABASE_URL   tiene que ser la de fut5-staging
//   SUPABASE_ANON  llave pública (anon) de fut5-staging
//   ETIQUETA       nombre de la corrida (antes, despues…)
// Salida: medidas-<ETIQUETA>.json y una tabla en el log.
import { writeFileSync } from "node:fs";
import { chromium, devices } from "playwright";
import { createServerClient } from "@supabase/ssr";

const STAGING = "https://acbcakqdlsguhktzbqin.supabase.co";
const { APP_SHARE_URL, TOKEN_HASH, SUPABASE_URL, SUPABASE_ANON, ETIQUETA = "corrida" } = process.env;

if (SUPABASE_URL !== STAGING) throw new Error("Seguro: solo fut5-staging.");
if (!APP_SHARE_URL || !/^https:\/\/[a-z0-9-]+\.vercel\.app\//.test(APP_SHARE_URL)) throw new Error("APP_SHARE_URL inválida.");
if (!TOKEN_HASH || !SUPABASE_ANON) throw new Error("Faltan TOKEN_HASH o SUPABASE_ANON.");

const app = new URL(APP_SHARE_URL);
const origen = app.origin;

// 1. Canjear el acceso de un solo uso por las cookies de sesión de @supabase/ssr.
const guardadas = [];
const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON, {
  cookies: {
    getAll: () => guardadas.map(({ name, value }) => ({ name, value })),
    setAll: (lista) => {
      for (const c of lista) {
        const i = guardadas.findIndex((g) => g.name === c.name);
        if (i >= 0) guardadas.splice(i, 1);
        if (c.value) guardadas.push(c);
      }
    },
  },
});
const { data, error } = await supabase.auth.verifyOtp({ token_hash: TOKEN_HASH, type: "recovery" });
if (error || !data.session) throw new Error(`No se pudo abrir la sesión: ${error?.message ?? "sin sesión"}`);
if (data.user?.email !== "dueno@staging.test") throw new Error("Seguro: la sesión no es del dueño de prueba.");
console.log(`Sesión de ${data.user.email} lista (${guardadas.length} cookies).`);

// 2. Recorrido: cada paso toca el link visible hacia `href`. En teléfono,
//    las pantallas fuera de la barra se abren desde "Más".
const PASOS = [
  "/admin/validaciones",
  "/admin/horarios",
  "/admin/mas",
  "/admin/reservas",
  "/admin/canchas",
  "/admin/insights",
  "/admin/clientes",
  "/admin",
];

async function medirPaso(page, href) {
  let enlace = page.locator(`a[href="${href}"]:visible`).first();
  if ((await enlace.count()) === 0) {
    await page.locator(`a[href="/admin/mas"]:visible`).first().click();
    await page.waitForURL((u) => u.pathname === "/admin/mas");
    await page.waitForFunction(() => !document.querySelector('main [aria-busy="true"]'), null, { timeout: 30_000 });
    enlace = page.locator(`a[href="${href}"]:visible`).first();
  }
  const rsc = [];
  const alResponder = async (res) => {
    const req = res.request();
    const h = req.headers();
    if (h["rsc"] === "1" && !h["next-router-prefetch"] && new URL(req.url()).pathname === href) {
      const t = req.timing();
      rsc.push({ ttfb: Math.round(t.responseStart), total: Math.round(t.responseEnd), servidor: res.headers()["x-vercel-id"] ?? "" });
    }
  };
  page.on("response", alResponder);
  const t0 = Date.now();
  await enlace.click();
  await page.waitForURL((u) => u.pathname === href, { timeout: 30_000 });
  const tUrl = Date.now() - t0;
  await page.waitForFunction(() => !document.querySelector('main [aria-busy="true"]'), null, { timeout: 30_000 });
  const tContenido = Date.now() - t0;
  await page.waitForTimeout(300);
  page.off("response", alResponder);
  return { href, tUrl, tContenido, rscTtfb: rsc[0]?.ttfb ?? null, region: rsc[0]?.servidor.split("::")[1] ?? "" };
}

async function correr(nombre, opciones) {
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext(opciones);
  // La protección de Vercel deja su cookie al abrir el enlace temporal.
  const page = await contexto.newPage();
  await page.goto(APP_SHARE_URL, { waitUntil: "domcontentloaded" });
  await contexto.addCookies(
    guardadas.map((c) => ({ name: c.name, value: c.value, url: origen, sameSite: "Lax", secure: true }))
  );
  const t0 = Date.now();
  await page.goto(`${origen}/admin`, { waitUntil: "load" });
  if (new URL(page.url()).pathname !== "/admin") throw new Error(`No entró al panel: ${page.url()}`);
  const cargaInicial = Date.now() - t0;
  await page.waitForTimeout(1500); // que corra el prefetch, como un usuario que mira la pantalla
  const pases = [];
  for (let pase = 1; pase <= 2; pase++) {
    const pasos = [];
    for (const href of PASOS) pasos.push(await medirPaso(page, href));
    pases.push(pasos);
  }
  await navegador.close();
  return { nombre, cargaInicial, pases };
}

const resultados = [
  await correr("telefono", { ...devices["iPhone 13"] }),
  await correr("escritorio", { viewport: { width: 1440, height: 900 } }),
];

const mediana = (xs) => {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
};
for (const r of resultados) {
  console.log(`\n== ${ETIQUETA} · ${r.nombre} · carga inicial del panel ${r.cargaInicial} ms`);
  r.pases.forEach((pasos, i) => {
    console.log(`-- pase ${i + 1}`);
    for (const p of pasos) console.log(`${p.href.padEnd(22)} url ${String(p.tUrl).padStart(5)} ms · contenido ${String(p.tContenido).padStart(5)} ms · rsc ttfb ${String(p.rscTtfb).padStart(5)} ms · ${p.region}`);
  });
  const todos = r.pases.flat();
  console.log(`MEDIANA ${r.nombre}: contenido ${mediana(todos.map((p) => p.tContenido))} ms · rsc ttfb ${mediana(todos.map((p) => p.rscTtfb))} ms`);
}
writeFileSync(`medidas-${ETIQUETA}.json`, JSON.stringify(resultados, null, 2));
