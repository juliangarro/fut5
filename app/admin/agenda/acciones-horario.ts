"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validarRegla } from "@/lib/admin/reglasHorario";
import { sumarMinutos } from "@/lib/admin/horas";
import { yaEmpezoCR } from "@/lib/fecha";
import { contar } from "@/lib/plural";
import type { Resultado } from "@/lib/hooks/useAccion";

const YA_NO_ESTA = "Esa hora acaba de cambiar. Ya te mostramos cómo quedó.";

function refrescar(canchaId: string) {
  revalidatePath("/admin/agenda");
  revalidatePath(`/admin/canchas/${canchaId}`);
}

/** Crea una regla semanal y publica sus horarios de las próximas semanas. */
export async function crearRegla(canchaId: string, formData: FormData): Promise<Resultado> {
  const r = validarRegla(formData);
  if ("error" in r) return r;

  const supabase = await createClient();
  const { error } = await supabase.from("reglas_horario").insert({ cancha_id: canchaId, ...r.datos });
  if (error) return { error: "No se pudo guardar el horario." };

  const { data: creados, error: errorGen } = await supabase.rpc("generar_slots_desde_reglas", { p_cancha_id: canchaId });
  refrescar(canchaId);
  if (errorGen) return { error: "El horario se guardó, pero las horas todavía no aparecen en la agenda. Recargá la página." };
  return { exito: `Horario guardado. Se agregaron ${contar(Number(creados ?? 0), "hora")} a la agenda.` };
}

/** Borra la regla y retira sus horarios futuros libres (los reservados se quedan). */
export async function eliminarRegla(canchaId: string, reglaId: string): Promise<Resultado> {
  const supabase = await createClient();
  await supabase.rpc("retirar_slots_de_regla", { p_regla_id: reglaId });
  const { error } = await supabase.from("reglas_horario").delete().eq("id", reglaId).eq("cancha_id", canchaId);
  if (error) return { error: "No se pudo borrar el horario." };
  refrescar(canchaId);
  return { exito: "Horario borrado. Las reservas ya hechas se mantienen." };
}

/** Bloquear (mantenimiento, evento) o desbloquear una hora libre. */
export async function alternarBloqueo(canchaId: string, slotId: string, bloquear: boolean): Promise<Resultado> {
  const supabase = await createClient();
  // Con .select() se sabe si de verdad cambió: si un jugador la reservó un
  // segundo antes, el filtro por estado no toca ninguna fila y no da error.
  const { data, error } = await supabase
    .from("slots")
    .update({ estado: bloquear ? "bloqueado" : "disponible" })
    .eq("id", slotId)
    .eq("cancha_id", canchaId)
    .eq("estado", bloquear ? "disponible" : "bloqueado")
    .select("id");
  refrescar(canchaId);
  if (error) return { error: "No se pudo guardar. Probá de nuevo." };
  if (!data?.length) return { error: YA_NO_ESTA };
  return { exito: bloquear ? "Hora bloqueada" : "La hora quedó libre" };
}

export async function cambiarPrecio(canchaId: string, slotId: string, precio: number): Promise<Resultado> {
  if (!Number.isFinite(precio) || precio <= 0) return { error: "Escribí el precio." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("slots")
    .update({ precio })
    .eq("id", slotId)
    .eq("cancha_id", canchaId)
    .in("estado", ["disponible", "bloqueado"])
    .select("id");
  refrescar(canchaId);
  if (error) return { error: "No se pudo guardar. Probá de nuevo." };
  if (!data?.length) return { error: YA_NO_ESTA };
  return { exito: "Precio cambiado" };
}

/** Agrega una hora suelta a un día, fuera del horario semanal. */
export async function agregarHora(canchaId: string, fecha: string, formData: FormData): Promise<Resultado> {
  const inicio = String(formData.get("hora_inicio") ?? "");
  const duracion = Number(formData.get("duracion"));
  const precio = Number(formData.get("precio"));

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(inicio)) return { error: "Elegí la hora." };
  if (!Number.isInteger(duracion) || duracion < 30 || duracion > 240) return { error: "Elegí cuánto dura el partido." };
  if (!Number.isFinite(precio) || precio <= 0) return { error: "Escribí el precio." };
  const fin = sumarMinutos(inicio, duracion);
  if (!fin) return { error: "El partido tiene que terminar antes de medianoche." };
  if (yaEmpezoCR(fecha, inicio)) return { error: "Esa hora ya pasó." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("slots")
    .insert({ cancha_id: canchaId, fecha, hora_inicio: inicio, hora_fin: fin, precio });
  if (error) {
    if (error.code === "23505" || error.code === "23P01") return { error: "Esa hora se cruza con otra que ya está en la agenda." };
    return { error: "No se pudo agregar la hora." };
  }
  refrescar(canchaId);
  return { exito: "Hora agregada" };
}
