import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";
import { horaActualCR, hoyCR } from "@/lib/fecha";
import { HORIZONTE_DIAS, generarSlotsDeRegla, type ReglaParaGenerar } from "@/lib/reglasHorario";

/**
 * Inserta los Slots que le faltan a cada regla dentro del horizonte
 * (hoy + HORIZONTE_DIAS). `ignoreDuplicates` sobre `slots_unicidad` hace que
 * un Slot ya existente en esa fecha/hora (creado a mano, por otra regla, o
 * reservado) quede intacto: nunca se pisa precio ni estado.
 *
 * Con el cliente del usuario, RLS (`slots_insert_admin`) restringe a sus
 * canchas; con el service role (cron) aplica a todas.
 */
export async function generarSlotsParaReglas(
  supabase: SupabaseClient<Database>,
  reglas: ReglaParaGenerar[]
): Promise<{ error: string | null; intentados: number }> {
  const desde = hoyCR();
  const ahora = horaActualCR();
  const filas = reglas.flatMap((regla) => generarSlotsDeRegla(regla, { desde, dias: HORIZONTE_DIAS, ahora }));
  if (filas.length === 0) return { error: null, intentados: 0 };

  const { error } = await supabase
    .from("slots")
    .upsert(filas, { onConflict: "cancha_id,fecha,hora_inicio", ignoreDuplicates: true });

  return { error: error?.message ?? null, intentados: filas.length };
}
