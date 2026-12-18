"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hoyCR } from "@/lib/fecha";
import { puedeCalificar, validarPuntaje } from "@/lib/calificaciones";

export async function cancelarReserva(reservaId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { data: reserva } = await supabase
    .from("reservas")
    .select("estado, futbolero_id")
    .eq("id", reservaId)
    .single();

  if (!reserva || reserva.futbolero_id !== user.id) {
    throw new Error("Reserva no encontrada");
  }
  // Regla de negocio (ver SPEC.md 5.2): solo se puede cancelar antes de subir
  // comprobante desde acá. La cancelación post-confirmación según política de
  // cancelación de la cancha queda fuera de este slice — ver DECISIONS.md.
  if (reserva.estado !== "creada") {
    throw new Error("Esta reserva ya no se puede cancelar desde acá.");
  }

  const { error } = await supabase
    .from("reservas")
    .update({ estado: "cancelada" })
    .eq("id", reservaId);

  if (error) throw new Error(error.message);

  revalidatePath(`/futbolero/reservas/${reservaId}`);
  revalidatePath("/futbolero/reservas");
}

/**
 * Calificar la cancha de una reserva jugada (roadmap Fase 2 #2). Devuelve el
 * error en vez de lanzar para que el componente lo muestre. El promedio de la
 * cancha lo recalcula el trigger `recalcular_rating_cancha`.
 */
export async function calificarReserva(
  reservaId: string,
  puntajeCrudo: number
): Promise<{ ok: true } | { error: string }> {
  const puntaje = validarPuntaje(puntajeCrudo);
  if (puntaje === null) return { error: "Elegí de 1 a 5 estrellas." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión expiró. Volvé a entrar." };

  const { data: reserva } = await supabase
    .from("reservas")
    .select("estado, futbolero_id, slot_id")
    .eq("id", reservaId)
    .single();
  if (!reserva || reserva.futbolero_id !== user.id) return { error: "Reserva no encontrada." };

  const { data: slot } = await supabase.from("slots").select("fecha, cancha_id").eq("id", reserva.slot_id).single();
  if (!slot) return { error: "Reserva no encontrada." };
  if (!puedeCalificar({ estado: reserva.estado, fecha: slot.fecha }, hoyCR())) {
    return { error: "Podés calificar la cancha después de jugar el partido." };
  }

  const { error } = await supabase.from("calificaciones").insert({
    cancha_id: slot.cancha_id,
    futbolero_id: user.id,
    reserva_id: reservaId,
    puntaje,
  });
  if (error) {
    if (error.code === "23505") return { error: "Ya calificaste esta reserva." };
    return { error: "No se pudo guardar la calificación. Intentá de nuevo." };
  }

  revalidatePath(`/futbolero/reservas/${reservaId}`);
  revalidatePath(`/futbolero/canchas/${slot.cancha_id}`);
  return { ok: true };
}
