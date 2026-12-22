"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Asistencia } from "@/lib/types/database";

export async function marcarAsistencia(reservaId: string, asistencia: Asistencia) {
  if (asistencia !== "llego" && asistencia !== "no_llego") throw new Error("Valor inválido");
  const supabase = await createClient();
  // autorizar_transicion_reserva (migración 23) exige que la reserva esté
  // confirmada, sea de una cancha propia y el partido ya haya empezado.
  const { error } = await supabase.from("reservas").update({ asistencia }).eq("id", reservaId);
  if (error) throw new Error("No se pudo guardar la asistencia.");
  revalidatePath("/admin/agenda");
  revalidatePath("/admin/reservas");
  revalidatePath("/admin/clientes");
}
