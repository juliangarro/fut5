"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { yaEmpezoCR } from "@/lib/fecha";
import { vencerReservasAlVuelo } from "@/lib/vencerAlVuelo";

/**
 * Aparta la hora. La reserva nace acá, ANTES de pagar (decisión de Julián, 22
 * dic): antes se creaba al tocar "Ya pagué", y otra persona podía tomar la hora
 * mientras se hacía el SINPE. El plazo (30 min) lo fija la base al insertar.
 *
 * Devuelve el id en vez de redirigir: con redirect() + revalidatePath() la
 * respuesta esperaba a que el servidor armara también la pantalla de pago, y
 * en staging el botón quedaba 4,3 s en "Apartando…". HojaApartar navega y
 * vacía el caché del cliente.
 */
export async function apartarHora(slotId: string): Promise<{ reservaId: string } | { error: string; tope?: true }> {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: slot },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("slots").select("id, precio, fecha, hora_inicio").eq("id", slotId).maybeSingle(),
    // Si otra reserva abandonada retenía esta hora, liberarla antes de intentar.
    vencerReservasAlVuelo(supabase),
  ]);
  if (!user) redirect("/login");
  if (!slot) return { error: "Esa hora ya no está. Elegí otra." };

  const { data: nueva, error } = await supabase
    .from("reservas")
    .insert({ futbolero_id: user.id, slot_id: slot.id, monto: slot.precio })
    .select("id")
    .single();
  if (nueva) return { reservaId: nueva.id };

  // Idempotente: quien ya la tiene apartada (dos toques, dos pestañas) sigue con la misma.
  const { data: propia } = await supabase
    .from("reservas")
    .select("id")
    .eq("slot_id", slotId)
    .eq("futbolero_id", user.id)
    .in("estado", ["creada", "pendiente_validacion"])
    .maybeSingle();
  if (propia) return { reservaId: propia.id };

  // Tope de reservas sin confirmar (migración 31).
  if (error?.code === "DC429") {
    return { error: "Ya tenés varias reservas sin confirmar. Pagá o cancelá una, o esperá a que la cancha confirme, para apartar otra.", tope: true };
  }

  // La base da el mismo código si la ganó otra persona o si ya empezó.
  return { error: yaEmpezoCR(slot.fecha, slot.hora_inicio) ? "Esa hora ya empezó. Elegí otra." : "Esa hora ya no está libre. Elegí otra." };
}
