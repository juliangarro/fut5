import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Asistencia, Database, EstadoReserva } from "@/lib/types/database";
import { idsDeFutboleros, nombreCliente } from "@/lib/clienteReserva";

export type FilaAgenda = {
  reservaId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  canchaId: string;
  canchaNombre: string;
  cliente: string;
  estado: EstadoReserva;
  monto: number;
  manual: boolean;
  asistencia: Asistencia | null;
};

const ESTADOS_AGENDA: EstadoReserva[] = ["creada", "pendiente_validacion", "confirmada"];

/**
 * Reservas activas (esperando pago, por validar o confirmadas) de las canchas
 * del dueño entre dos fechas (dueño #12, odd/tasks/fase-1-2.md S8).
 * Consultas separadas en vez de embeds, igual que lib/admin/panel.ts.
 */
export async function cargarAgenda(
  supabase: SupabaseClient<Database>,
  adminId: string,
  desde: string,
  hasta: string,
  canchaId: string | null
): Promise<FilaAgenda[]> {
  let qCanchas = supabase.from("canchas").select("id, nombre").eq("admin_id", adminId);
  if (canchaId) qCanchas = qCanchas.eq("id", canchaId);
  const { data: canchas } = await qCanchas;
  if (!canchas?.length) return [];
  const nombreCancha = new Map(canchas.map((c) => [c.id, c.nombre]));

  const { data: slots } = await supabase
    .from("slots")
    .select("id, cancha_id, fecha, hora_inicio, hora_fin")
    .in("cancha_id", canchas.map((c) => c.id))
    .gte("fecha", desde)
    .lte("fecha", hasta);
  if (!slots?.length) return [];
  const slotPorId = new Map(slots.map((s) => [s.id, s]));

  const { data: reservas } = await supabase
    .from("reservas")
    .select("id, slot_id, futbolero_id, cliente_nombre, origen, estado, monto, asistencia")
    .in("slot_id", slots.map((s) => s.id))
    .in("estado", ESTADOS_AGENDA);
  if (!reservas?.length) return [];

  const ids = idsDeFutboleros(reservas);
  const { data: usuarios } = ids.length
    ? await supabase.from("usuarios").select("id, nombre").in("id", ids)
    : { data: [] };
  const nombreUsuario = new Map((usuarios ?? []).map((u) => [u.id, u.nombre]));

  return ordenarAgenda(
    reservas.flatMap((r) => {
      const s = slotPorId.get(r.slot_id);
      if (!s) return [];
      return [
        {
          reservaId: r.id,
          fecha: s.fecha,
          horaInicio: s.hora_inicio,
          horaFin: s.hora_fin,
          canchaId: s.cancha_id,
          canchaNombre: nombreCancha.get(s.cancha_id) ?? "",
          cliente: nombreCliente(r, nombreUsuario),
          estado: r.estado,
          monto: r.monto,
          manual: r.origen === "manual",
          asistencia: r.asistencia,
        },
      ];
    })
  );
}

export function ordenarAgenda(filas: FilaAgenda[]): FilaAgenda[] {
  return [...filas].sort((a, b) =>
    (a.fecha + a.horaInicio + a.canchaNombre).localeCompare(b.fecha + b.horaInicio + b.canchaNombre)
  );
}

export function agruparPorFecha(filas: FilaAgenda[]): { fecha: string; filas: FilaAgenda[] }[] {
  const grupos = new Map<string, FilaAgenda[]>();
  for (const f of ordenarAgenda(filas)) {
    grupos.set(f.fecha, [...(grupos.get(f.fecha) ?? []), f]);
  }
  return [...grupos].map(([fecha, filas]) => ({ fecha, filas }));
}
