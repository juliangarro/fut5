import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";
import { elegirLlave } from "./llaves";

// Bypasea RLS. Usar únicamente en Route Handlers server-side para operaciones
// que un usuario autenticado no puede hacer por diseño (ej. expirar reservas
// vencidas, insertar notificaciones). Nunca importar desde código de cliente.
export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const llave = elegirLlave(url, [
    process.env.SUPABASE_STAGING_SERVICE_ROLE_KEY,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  ]);
  return createSupabaseClient<Database>(
    url,
    llave!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
