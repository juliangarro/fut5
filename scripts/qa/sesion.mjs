#!/usr/bin/env node
// Abre una sesión de una cuenta de prueba (@staging.test) y la guarda como
// archivo de estado para agent-browser (`--state <archivo>`) y Playwright
// (`storage_state`), sin escribir ni leer contraseñas.
//
// Uso:
//   node scripts/qa/sesion.mjs <correo> <archivo-estado.json> <url-de-la-app> [token-hash]
//
// - Supabase LOCAL, sin token-hash: pide el acceso de un solo uso con la
//   service role local (SUPABASE_SERVICE_ROLE_KEY) y lo canjea.
// - Staging (fut5-staging): pasá el token-hash que devuelve
//   scripts/qa/acceso-un-uso.sql. Solo hace falta la anon key, que es pública.
//
// Variables: NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY (y la
// service role en local). Producción está bloqueada.
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const [correo, archivo, appUrl, tokenHashArg] = process.argv.slice(2);
if (!correo || !archivo || !appUrl) {
  console.error("Uso: node scripts/qa/sesion.mjs <correo> <archivo-estado.json> <url-de-la-app> [token-hash]");
  process.exit(2);
}

const STAGING_REF = "acbcakqdlsguhktzbqin";
const PROD_REF = "pjpfkqfkbqbpjxuulnea";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const esLocal = (u) => /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(u);
const esStaging = url === `https://${STAGING_REF}.supabase.co`;
const appEsPreview = /^https:\/\/[a-z0-9-]+\.vercel\.app(\/|$)/.test(appUrl);

if (url.includes(PROD_REF) || !(esLocal(url) || esStaging)) {
  console.error(`Seguro: solo el Supabase local o fut5-staging ("${url}"). Abortando.`);
  process.exit(1);
}
if (!(esLocal(appUrl) || (esStaging && appEsPreview))) {
  console.error(`Seguro: la app tiene que ser local o un preview de Vercel contra staging ("${appUrl}"). Abortando.`);
  process.exit(1);
}
if (!correo.endsWith("@staging.test")) {
  console.error("Seguro: solo cuentas @staging.test.");
  process.exit(1);
}
if (!anon) {
  console.error("Falta NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  process.exit(1);
}

let tokenHash = tokenHashArg;
if (!tokenHash) {
  if (!esLocal(url) || !serviceRole) {
    console.error("Sin token-hash solo funciona en local, con SUPABASE_SERVICE_ROLE_KEY. En staging, corré scripts/qa/acceso-un-uso.sql.");
    process.exit(1);
  }
  const admin = createClient(url, serviceRole, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: correo });
  if (error || !data?.properties?.hashed_token) {
    console.error(`No se pudo generar el acceso de ${correo}: ${error?.message ?? "sin token"}`);
    process.exit(1);
  }
  tokenHash = data.properties.hashed_token;
}

// El cliente de servidor de @supabase/ssr escribe las cookies con el mismo
// nombre y formato que lee la app, así no hay que imitarlo a mano.
const cookies = [];
const ssr = createServerClient(url, anon, {
  cookies: { getAll: () => [], setAll: (lista) => cookies.push(...lista) },
});
const { data: sesion, error: errOtp } = await ssr.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
if (errOtp || cookies.length === 0) {
  console.error(`No se pudo abrir la sesión de ${correo}: ${errOtp?.message ?? "sin cookies"}`);
  process.exit(1);
}
if (sesion?.user?.email !== correo) {
  console.error(`El acceso no es de ${correo}. Abortando.`);
  process.exit(1);
}

const { hostname, protocol } = new URL(appUrl);
const estado = {
  cookies: cookies
    .filter((c) => c.value)
    .map((c) => ({
      name: c.name,
      value: c.value,
      domain: hostname,
      path: "/",
      expires: -1,
      httpOnly: false,
      secure: protocol === "https:",
      sameSite: "Lax",
    })),
  origins: [],
};
writeFileSync(archivo, JSON.stringify(estado));
console.log(`Sesión de ${correo} guardada en ${archivo} (${estado.cookies.length} cookie(s)).`);
