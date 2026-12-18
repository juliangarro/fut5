"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validarRegla } from "@/lib/admin/reglasHorario";

const ruta = (canchaId: string) => `/admin/canchas/${canchaId}/slots/nueva`;

export type EstadoRegla = { error: string } | { exito: string } | undefined;

/** Crea una regla semanal y publica sus horarios de las próximas semanas. */
export async function crearRegla(canchaId: string, _prev: EstadoRegla, formData: FormData): Promise<EstadoRegla> {
  const r = validarRegla(formData);
  if ("error" in r) return r;

  const supabase = await createClient();
  const { error } = await supabase.from("reglas_horario").insert({ cancha_id: canchaId, ...r.datos });
  if (error) return { error: "No se pudo guardar el horario semanal." };

  const { data: creados, error: errorGen } = await supabase.rpc("generar_slots_desde_reglas", { p_cancha_id: canchaId });
  revalidatePath(ruta(canchaId));
  if (errorGen) return { error: "Se guardó el horario semanal, pero no se pudieron publicar los horarios. Recargá la página." };
  return { exito: `Listo: se publicaron ${creados ?? 0} horarios de las próximas 4 semanas.` };
}

/** Borra la regla y retira sus horarios futuros libres (los reservados se quedan). */
export async function eliminarRegla(canchaId: string, reglaId: string) {
  const supabase = await createClient();
  await supabase.rpc("retirar_slots_de_regla", { p_regla_id: reglaId });
  const { error } = await supabase.from("reglas_horario").delete().eq("id", reglaId).eq("cancha_id", canchaId);
  if (error) throw new Error("No se pudo borrar el horario semanal.");
  revalidatePath(ruta(canchaId));
}

/** Bloquear (mantenimiento, evento) o desbloquear un horario libre. */
export async function alternarBloqueo(canchaId: string, slotId: string, bloquear: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("slots")
    .update({ estado: bloquear ? "bloqueado" : "disponible" })
    .eq("id", slotId)
    .eq("cancha_id", canchaId)
    .eq("estado", bloquear ? "disponible" : "bloqueado");
  if (error) throw new Error("No se pudo cambiar el horario.");
  revalidatePath(ruta(canchaId));
}

export async function cambiarPrecio(canchaId: string, slotId: string, precio: number) {
  if (!Number.isFinite(precio) || precio <= 0) throw new Error("Precio inválido.");
  const supabase = await createClient();
  const { error } = await supabase.from("slots").update({ precio }).eq("id", slotId).eq("cancha_id", canchaId);
  if (error) throw new Error("Solo se cambia el precio de un horario libre o bloqueado.");
  revalidatePath(ruta(canchaId));
}
