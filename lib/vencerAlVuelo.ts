import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";

/**
 * Vence las reservas cuyo plazo ya pasó antes de leer horarios
 * (odd/tasks/fase-1-2.md S5). El cron de Vercel Hobby corre 1 vez al día,
 * así que sin esto un horario abandonado podía verse "Ocupado" durante
 * horas. Un fallo acá no debe romper la página: en el peor caso se ve el
 * estado de antes, igual que sin esta llamada.
 */
export async function vencerReservasAlVuelo(supabase: SupabaseClient<Database>): Promise<void> {
  try {
    await supabase.rpc("expirar_reservas_vencidas");
  } catch {
    // ignorado a propósito, ver arriba
  }
}
