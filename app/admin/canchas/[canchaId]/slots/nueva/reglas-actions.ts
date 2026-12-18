"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hoyCR } from "@/lib/fecha";
import { validarRegla } from "@/lib/reglasHorario";
import { generarSlotsParaReglas } from "@/lib/admin/generarSlots";

// Reglas de horario recurrentes (roadmap Fase 1 #1). Todo con el cliente del
// usuario: RLS (`reglas_horario_*_propia`, `slots_*_admin`) limita a las
// canchas del AdminCancha logueado; no hace falta re-chequear la propiedad acá.

type Estado = { error: string } | { exito: string } | undefined;

function rutaHorarios(canchaId: string) {
  return `/admin/canchas/${canchaId}/slots/nueva`;
}

export async function crearRegla(canchaId: string, _prev: Estado, formData: FormData): Promise<Estado> {
  const validada = validarRegla({
    dias: formData.getAll("dias").map(String),
    hora_inicio: String(formData.get("hora_inicio") ?? ""),
    hora_fin: String(formData.get("hora_fin") ?? ""),
    duracion: String(formData.get("duracion") ?? ""),
    precio: String(formData.get("precio") ?? ""),
  });
  if ("error" in validada) return validada;

  const supabase = await createClient();
  const { data: regla, error } = await supabase
    .from("reglas_horario")
    .insert({ cancha_id: canchaId, ...validada.regla })
    .select("id, cancha_id, dias_semana, hora_inicio, hora_fin, duracion_bloque_minutos, precio")
    .single();

  if (error || !regla) return { error: error?.message ?? "No se pudo guardar la regla." };

  const { error: errorSlots } = await generarSlotsParaReglas(supabase, [regla]);
  revalidatePath(rutaHorarios(canchaId));
  if (errorSlots) {
    // La regla quedó guardada; el cron diario reintenta generar los Slots.
    return { error: `La regla se guardó, pero no se pudieron generar los horarios: ${errorSlots}` };
  }
  return { exito: "Regla creada. Ya están publicados los horarios de las próximas 2 semanas." };
}

export async function cambiarActivaRegla(canchaId: string, reglaId: string, activa: boolean) {
  const supabase = await createClient();
  const { data: regla, error } = await supabase
    .from("reglas_horario")
    .update({ activa })
    .eq("id", reglaId)
    .select("id, cancha_id, dias_semana, hora_inicio, hora_fin, duracion_bloque_minutos, precio")
    .single();
  if (error || !regla) return { error: error?.message ?? "No se pudo actualizar la regla." };

  // Al reanudar, rellenar el horizonte sin esperar al cron.
  if (activa) await generarSlotsParaReglas(supabase, [regla]);
  revalidatePath(rutaHorarios(canchaId));
  return { ok: true as const };
}

/**
 * Elimina la regla y los Slots futuros que generó, pero solo los que siguen
 * `disponible` y nunca tuvieron una reserva (reservas.slot_id es
 * `on delete restrict`, y aunque no lo fuera, borrar historial de pagos no es
 * aceptable). El resto queda como horario suelto (`regla_recurrente_id` pasa
 * a null por la FK `on delete set null`).
 */
export async function eliminarRegla(canchaId: string, reglaId: string) {
  const supabase = await createClient();

  const { data: candidatos, error: errorCandidatos } = await supabase
    .from("slots")
    .select("id")
    .eq("regla_recurrente_id", reglaId)
    .eq("estado", "disponible")
    .gte("fecha", hoyCR());
  if (errorCandidatos) return { error: errorCandidatos.message };

  const idsCandidatos = (candidatos ?? []).map((s) => s.id);
  if (idsCandidatos.length > 0) {
    const { data: conHistorial, error: errorHistorial } = await supabase
      .from("reservas")
      .select("slot_id")
      .in("slot_id", idsCandidatos);
    if (errorHistorial) return { error: errorHistorial.message };

    const ocupados = new Set((conHistorial ?? []).map((r) => r.slot_id));
    const aBorrar = idsCandidatos.filter((id) => !ocupados.has(id));
    if (aBorrar.length > 0) {
      const { error: errorBorrar } = await supabase.from("slots").delete().in("id", aBorrar);
      if (errorBorrar) return { error: errorBorrar.message };
    }
  }

  const { error } = await supabase.from("reglas_horario").delete().eq("id", reglaId);
  if (error) return { error: error.message };

  revalidatePath(rutaHorarios(canchaId));
  return { ok: true as const };
}
