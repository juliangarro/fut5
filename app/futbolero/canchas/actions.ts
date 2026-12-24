"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { yaEmpezoCR } from "@/lib/fecha";
import { vencerReservasAlVuelo } from "@/lib/vencerAlVuelo";

/**
 * Aparta la hora y lleva a pagarla. La reserva nace acá, ANTES de pagar
 * (decisión de Julián, 22 dic): antes se creaba al tocar "Ya pagué", y otra
 * persona podía tomar la hora mientras se hacía el SINPE. El plazo (30 min) lo
 * fija la base al insertar.
 */
export async function apartarHora(slotId: string): Promise<{ error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Si otra reserva abandonada retenía esta hora, liberarla antes de intentar.
  await vencerReservasAlVuelo(supabase);

  const propia = async () => {
    const { data } = await supabase
      .from("reservas")
      .select("id")
      .eq("slot_id", slotId)
      .eq("futbolero_id", user.id)
      .in("estado", ["creada", "pendiente_validacion"])
      .maybeSingle();
    return data?.id ?? null;
  };

  // Idempotente: quien ya la tiene apartada (dos toques, dos pestañas) sigue con la misma.
  let reservaId = await propia();
  if (!reservaId) {
    const { data: slot } = await supabase.from("slots").select("id, precio, fecha, hora_inicio").eq("id", slotId).maybeSingle();
    if (!slot) return { error: "Esa hora ya no está. Elegí otra." };

    const { data: nueva } = await supabase
      .from("reservas")
      .insert({ futbolero_id: user.id, slot_id: slot.id, monto: slot.precio })
      .select("id")
      .single();

    reservaId = nueva?.id ?? (await propia());
    if (!reservaId) {
      revalidatePath("/futbolero", "layout");
      // La base da el mismo código si la ganó otra persona o si ya empezó.
      return { error: yaEmpezoCR(slot.fecha, slot.hora_inicio) ? "Esa hora ya empezó. Elegí otra." : "Esa hora ya no está libre. Elegí otra." };
    }
  }

  // La hora deja de verse libre al volver a Buscar o a la cancha.
  revalidatePath("/futbolero", "layout");
  redirect(`/futbolero/reservas/${reservaId}`);
}
