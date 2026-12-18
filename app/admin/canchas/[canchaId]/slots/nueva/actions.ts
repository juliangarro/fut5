"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function crearSlot(
  canchaId: string,
  _prevState: { error: string } | undefined,
  formData: FormData
) {
  const fecha = String(formData.get("fecha") ?? "");
  const horaInicio = String(formData.get("hora_inicio") ?? "");
  const horaFin = String(formData.get("hora_fin") ?? "");
  const precio = Number(formData.get("precio"));

  if (!fecha || !horaInicio || !horaFin || !precio || precio <= 0) {
    return { error: "Completá todos los campos con valores válidos." };
  }
  if (horaFin <= horaInicio) {
    return { error: "La hora de fin debe ser posterior a la de inicio." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("slots").insert({
    cancha_id: canchaId,
    fecha,
    hora_inicio: horaInicio,
    hora_fin: horaFin,
    precio,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "Ya existe un horario para esa cancha en esa fecha y hora." };
    }
    return { error: error.message };
  }

  revalidatePath(`/admin/canchas/${canchaId}/slots/nueva`);
  redirect(`/admin/canchas/${canchaId}/slots/nueva?creado=1`);
}

// --- Editar/borrar horarios (roadmap Fase 1 #2) ------------------------------
// RLS (`slots_update_admin`, `slots_delete_admin`) limita a las canchas del
// AdminCancha. Cada UPDATE filtra además por el estado de origen: si entre
// que se cargó la pantalla y el clic alguien reservó el Slot, el UPDATE no
// encuentra fila y no pisa la reserva.

type ResultadoAccionSlot = { ok: true } | { error: string };

async function cambiarEstadoSlot(
  canchaId: string,
  slotId: string,
  desde: "disponible" | "bloqueado",
  hacia: "disponible" | "bloqueado"
): Promise<ResultadoAccionSlot> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("slots")
    .update({ estado: hacia })
    .eq("id", slotId)
    .eq("cancha_id", canchaId)
    .eq("estado", desde)
    .select("id");
  if (error) return { error: error.message };
  if (!data || data.length === 0) {
    return { error: "Este horario cambió mientras tanto (puede que alguien lo haya reservado). Recargá la página." };
  }
  revalidatePath(`/admin/canchas/${canchaId}/slots/nueva`);
  return { ok: true };
}

export async function bloquearSlot(canchaId: string, slotId: string) {
  return cambiarEstadoSlot(canchaId, slotId, "disponible", "bloqueado");
}

export async function desbloquearSlot(canchaId: string, slotId: string) {
  return cambiarEstadoSlot(canchaId, slotId, "bloqueado", "disponible");
}

export async function eliminarSlot(canchaId: string, slotId: string): Promise<ResultadoAccionSlot> {
  const supabase = await createClient();

  const { count, error: errorHistorial } = await supabase
    .from("reservas")
    .select("id", { count: "exact", head: true })
    .eq("slot_id", slotId);
  if (errorHistorial) return { error: errorHistorial.message };
  if ((count ?? 0) > 0) {
    return { error: "Este horario ya tuvo reservas, así que no se puede borrar. Podés bloquearlo." };
  }

  const { data, error } = await supabase
    .from("slots")
    .delete()
    .eq("id", slotId)
    .eq("cancha_id", canchaId)
    .in("estado", ["disponible", "bloqueado"])
    .select("id");
  if (error) {
    // 23503: una reserva se creó entre el chequeo y el delete (FK restrict).
    if (error.code === "23503") return { error: "Alguien acaba de reservar este horario. Recargá la página." };
    return { error: error.message };
  }
  if (!data || data.length === 0) return { error: "Este horario ya no se puede borrar. Recargá la página." };

  revalidatePath(`/admin/canchas/${canchaId}/slots/nueva`);
  return { ok: true };
}
