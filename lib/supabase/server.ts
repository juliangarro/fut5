import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { ipDeLaPersona } from "./ip";
import type { Database } from "@/lib/types/database";

// Cliente para Server Components / Route Handlers / Server Actions.
// Actúa como el usuario autenticado (RLS aplica normalmente) — nunca usar
// para operaciones que requieran bypassear RLS, para eso ver service-role.ts.
export async function createClient() {
  return crearCliente(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}

/**
 * Solo para entrar, registrarse y recuperar la contraseña. Le pasa a Supabase
 * Auth la IP de la persona, para que el límite de intentos cuente por persona
 * y no por servidor. Supabase la acepta únicamente con una llave secreta y
 * con "IP address forwarding" encendido en Auth > Rate Limits; sin
 * SUPABASE_SECRET_KEY se usa el cliente de siempre.
 *
 * Nunca hacer consultas de datos con este cliente: para eso, createClient().
 */
export async function createClienteDeEntrada() {
  const llave = process.env.SUPABASE_SECRET_KEY;
  const ip = ipDeLaPersona(await headers());
  if (!llave?.startsWith("sb_secret_") || !ip) return createClient();
  return crearCliente(llave, { "sb-forwarded-for": ip });
}

async function crearCliente(llave: string, headersExtra?: Record<string, string>) {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    llave,
    {
      ...(headersExtra && { global: { headers: headersExtra } }),
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Se llama desde un Server Component sin permiso de escritura;
            // el middleware ya se encarga de refrescar la sesión en ese caso.
          }
        },
      },
    }
  );
}
