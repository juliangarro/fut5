import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, EstadoReserva } from "@/lib/types/database";
import { idsDeFutboleros } from "@/lib/clienteReserva";
import { yaEmpezoCR } from "@/lib/fecha";
import type { HoraAgenda } from "@/lib/admin/horas";

const ACTIVAS: EstadoReserva[] = ["creada", "pendiente_validacion", "confirmada"];

/**
 * Horas de las canchas del dueño en los días pedidos, con su reserva activa.
 * Trae varios días juntos para que cambiar de día en la Agenda no espere al
 * servidor. Consultas separadas en vez de embeds, igual que lib/admin/agenda.ts.
 */
export async function cargarHoras(
  supabase: SupabaseClient<Database>,
  canchaIds: string[],
  fechas: string[]
): Promise<HoraAgenda[]> {
  if (!canchaIds.length) return [];
  const { data: slots } = await supabase
    .from("slots")
    .select("id, cancha_id, fecha, hora_inicio, hora_fin, precio, estado")
    .in("cancha_id", canchaIds)
    .in("fecha", fechas)
    .order("fecha")
    .order("hora_inicio");
  if (!slots?.length) return [];

  const { data: reservas } = await supabase
    .from("reservas")
    .select("id, slot_id, futbolero_id, cliente_nombre, cliente_telefono, origen, estado, monto, asistencia")
    .in("slot_id", slots.map((s) => s.id))
    .in("estado", ACTIVAS);

  const ids = idsDeFutboleros(reservas ?? []);
  const { data: usuarios } = ids.length
    ? await supabase.from("usuarios").select("id, nombre").in("id", ids)
    : { data: [] };
  const nombrePorId = new Map((usuarios ?? []).map((u) => [u.id, u.nombre]));
  const reservaPorSlot = new Map((reservas ?? []).map((r) => [r.slot_id, r]));

  return slots.map((s) => {
    const r = reservaPorSlot.get(s.id);
    return {
      slotId: s.id,
      canchaId: s.cancha_id,
      fecha: s.fecha,
      horaInicio: s.hora_inicio,
      horaFin: s.hora_fin,
      precio: s.precio,
      estado: s.estado,
      empezo: yaEmpezoCR(s.fecha, s.hora_inicio),
      reserva: r
        ? {
            id: r.id,
            cliente: r.futbolero_id ? (nombrePorId.get(r.futbolero_id) ?? "Jugador") : (r.cliente_nombre ?? "Cliente"),
            telefono: r.cliente_telefono,
            estado: r.estado,
            monto: r.monto,
            manual: r.origen === "manual",
            asistencia: r.asistencia,
          }
        : null,
    };
  });
}
