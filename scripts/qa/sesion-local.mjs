#!/usr/bin/env node
// Abre una sesión de una cuenta de prueba en el Supabase LOCAL y la guarda
// como archivo de estado para agent-browser (`--state <archivo>`), sin
// escribir ni leer contraseñas: pide un enlace de un solo uso con la service
// role local y lo canjea acá mismo.
//
// Uso:
//   node scripts/qa/sesion-local.mjs <correo> <archivo-estado.json> [url-de-la-app]
//
// Variables: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY y
// SUPABASE_SERVICE_ROLE_KEY del Supabase local (`npx supabase status -o env`).
// Nunca contra producción ni staging: aborta si la URL no es local.
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const [correo, archivo, appUrl = "http://localhost:3000"] = process.argv.slice(2);
if (!correo || !archivo) {
  console.error("Uso: node scripts/qa/sesion-local.mjs <correo> <archivo-estado.json> [url-de-la-app]");
  process.exit(2);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const esLocal = (u) => /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(u);
if (!esLocal(url) || !esLocal(appUrl)) {
  console.error(`Seguro: solo Supabase y app locales (Supabase="${url}", app="${appUrl}"). Abortando.`);
  process.exit(1);
}
if (!anon || !serviceRole) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_ANON_KEY o SUPABASE_SERVICE_ROLE_KEY del Supabase local.");
  process.exit(1);
}

const admin = createClient(url, serviceRole, { auth: { autoRefreshToken: false, persistSession: false } });
const { data: enlace, error: errEnlace } = await admin.auth.admin.generateLink({ type: "magiclink", email: correo });
if (errEnlace || !enlace?.properties?.hashed_token) {
  console.error(`No se pudo generar el acceso de ${correo}: ${errEnlace?.message ?? "sin token"}`);
  process.exit(1);
}

// El cliente de servidor de @supabase/ssr escribe las cookies con el mismo
// nombre y formato que lee la app, así no hay que imitarlo a mano.
const cookies = [];
const ssr = createServerClient(url, anon, {
  cookies: { getAll: () => [], setAll: (lista) => cookies.push(...lista) },
});
const { error: errOtp } = await ssr.auth.verifyOtp({ type: "magiclink", token_hash: enlace.properties.hashed_token });
if (errOtp || cookies.length === 0) {
  console.error(`No se pudo abrir la sesión de ${correo}: ${errOtp?.message ?? "sin cookies"}`);
  process.exit(1);
}

const dominio = new URL(appUrl).hostname;
const estado = {
  cookies: cookies
    .filter((c) => c.value)
    .map((c) => ({
      name: c.name,
      value: c.value,
      domain: dominio,
      path: "/",
      expires: -1,
      httpOnly: false,
      secure: false,
      sameSite: "Lax",
    })),
  origins: [],
};
writeFileSync(archivo, JSON.stringify(estado));
console.log(`Sesión de ${correo} guardada en ${archivo} (${estado.cookies.length} cookie(s)).`);
