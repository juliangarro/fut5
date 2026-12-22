import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { notificar } from "@/lib/notificaciones";
import { conPunto, formatearFechaLarga, formatearRangoHoras } from "@/lib/formato";

export type EventoReserva = "comprobante_subido" | "confirmada" | "rechazada";

/**
 * Avisa a quien corresponde un cambio en una reserva. Usa el service role
 * para leer datos de las dos partes (el admin no ve todo del futbolero y al
 * revés). Pensado para correr dentro de `after()`: nunca lanza.
 */
export async function avisarCambioReserva(reservaId: string, evento: EventoReserva): Promise<void> {
  try {
    const supabase = createServiceRoleClient();
    const { data: reserva } = await supabase
      .from("reservas")
      .select("id, futbolero_id, slot_id, motivo_rechazo")
      .eq("id", reservaId)
      .single();
    if (!reserva) return;
    const { data: slot } = await supabase.from("slots").select("cancha_id, fecha, hora_inicio, hora_fin").eq("id", reserva.slot_id).single();
    if (!slot) return;
    const { data: cancha } = await supabase.from("canchas").select("nombre, admin_id").eq("id", slot.cancha_id).single();
    if (!cancha) return;

    // Fecha absoluta: el aviso queda guardado y se lee días después, cuando
    // "mañana" ya no es cierto (en staging, un aviso del viernes decía
    // "mañana" el domingo).
    const cuando = cuandoDelAviso(slot.fecha, slot.hora_inicio, slot.hora_fin);
    const aviso = componerAviso(evento, { reservaId, cancha: cancha.nombre, cuando, motivo: reserva.motivo_rechazo });
    const destinatario = evento === "comprobante_subido" ? cancha.admin_id : reserva.futbolero_id;
    if (!destinatario) return;
    await notificar(supabase, destinatario, aviso);
  } catch (e) {
    console.error("[avisarCambioReserva]", evento, reservaId, e);
  }
}

export function cuandoDelAviso(fecha: string, horaInicio: string, horaFin: string): string {
  return `${formatearFechaLarga(fecha)}, ${formatearRangoHoras(horaInicio, horaFin)}`;
}

export function componerAviso(
  evento: EventoReserva,
  d: { reservaId: string; cancha: string; cuando: string; motivo: string | null }
) {
  switch (evento) {
    case "comprobante_subido":
      return {
        tipo: "comprobante_subido",
        titulo: "Llegó un pago",
        cuerpo: `${conPunto(`${d.cancha}, ${d.cuando}`)} Revisalo para confirmar la reserva.`,
        url: `/admin/validaciones?reserva=${d.reservaId}`,
      };
    case "confirmada":
      return {
        tipo: "reserva_confirmada",
        titulo: "¡Reserva confirmada!",
        cuerpo: `${conPunto(`${d.cancha}, ${d.cuando}`)} Te esperamos.`,
        url: `/futbolero/reservas/${d.reservaId}`,
      };
    case "rechazada":
      return {
        tipo: "reserva_rechazada",
        titulo: "Comprobante rechazado",
        cuerpo: `${conPunto(`${d.cancha}, ${d.cuando}`)}${d.motivo ? ` Motivo: ${d.motivo}` : ""}`,
        url: `/futbolero/reservas/${d.reservaId}`,
      };
  }
}
