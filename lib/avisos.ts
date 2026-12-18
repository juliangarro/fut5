import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";

/** Últimos avisos del usuario; los marca leídos después de traerlos. */
export async function leerAvisos(supabase: SupabaseClient<Database>, userId: string) {
  const { data } = await supabase
    .from("notificaciones")
    .select("id, titulo, cuerpo, url, created_at, leida_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  const noLeidos = (data ?? []).filter((a) => !a.leida_at).map((a) => a.id);
  if (noLeidos.length) {
    await supabase.from("notificaciones").update({ leida_at: new Date().toISOString() }).in("id", noLeidos);
  }
  return data ?? [];
}
