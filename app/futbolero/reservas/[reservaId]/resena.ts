"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validarResena } from "@/lib/resenas";

export type EstadoResena = { error: string } | { exito: true } | undefined;

export async function dejarResena(reservaId: string, _prev: EstadoResena, formData: FormData): Promise<EstadoResena> {
  const datos = validarResena(formData);
  if ("error" in datos) return datos;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión venció. Volvé a entrar." };

  const { data: reserva } = await supabase.from("reservas").select("slot_id").eq("id", reservaId).single();
  if (!reserva) return { error: "Reserva no encontrada." };
  const { data: slot } = await supabase.from("slots").select("cancha_id").eq("id", reserva.slot_id).single();
  if (!slot) return { error: "Reserva no encontrada." };

  // La policy calificaciones_insert_propia (migración 16) valida que la
  // reserva sea suya, esté confirmada y el horario ya haya terminado.
  const { error } = await supabase.from("calificaciones").insert({
    cancha_id: slot.cancha_id,
    futbolero_id: user.id,
    reserva_id: reservaId,
    puntaje: datos.puntaje,
    comentario: datos.comentario,
  });

  if (error) {
    if (error.code === "23505") return { error: "Ya calificaste este partido." };
    return { error: "Todavía no se puede calificar este partido." };
  }

  revalidatePath(`/futbolero/reservas/${reservaId}`);
  revalidatePath(`/futbolero/canchas/${slot.cancha_id}`);
  return { exito: true };
}
