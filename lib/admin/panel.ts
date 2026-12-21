import "server-only";
import { idsDeFutboleros, nombreCliente } from "@/lib/clienteReserva";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";
import { hoyCR, sumarDiasCR, yaEmpezoCR } from "@/lib/fecha";
import { calcularInsights } from "@/lib/insights";
import { contarPendientes } from "@/lib/admin/contarPendientes";

export type ProximoPartido = {
  reservaId: string;
  futboleroNombre: string;
  canchaId: string;
  fecha: string;
  horaInicio: string;
  monto: number;
};

export type DatosPanel = {
  reservasHoy: number;
  /** null si ayer no había horarios cargados (sin base de comparación). */
  reservasHoyDeltaAyer: number | null;
  ingresosHoy: number;
  ocupacionSemana: number;
  rating: number | null;
  totalCalificaciones: number;
  horariosSemanaPorCancha: Record<string, number>;
  proximosPartidos: ProximoPartido[];
  pendientes: { total: number; expiraMasProxima: string | null };
};

const VACIO: DatosPanel = {
  reservasHoy: 0,
  reservasHoyDeltaAyer: null,
  ingresosHoy: 0,
  ocupacionSemana: 0,
  rating: null,
  totalCalificaciones: 0,
  horariosSemanaPorCancha: {},
  proximosPartidos: [],
  pendientes: { total: 0, expiraMasProxima: null },
};

/**
 * Métricas del panel del admin (Fase 10 de plan-rediseno-dale-cancha.md).
 * Solo lecturas nuevas, ninguna toca la máquina de estados. Definiciones
 * de cada métrica documentadas en DECISIONS.md — no reinterpretar acá sin
 * actualizar ese registro.
 */
export async function datosPanel(
  supabase: SupabaseClient<Database>,
  adminId: string
): Promise<DatosPanel> {
  const { data: canchas } = await supabase.from("canchas").select("id").eq("admin_id", adminId);
  const canchaIds = (canchas ?? []).map((c) => c.id);
  if (canchaIds.length === 0) return VACIO;

  const hoy = hoyCR();
  const ayer = sumarDiasCR(hoy, -1);
  const finSemana = sumarDiasCR(hoy, 6);

  // Cada cadena (horarios → reservas → nombres) depende de la anterior, pero
  // las cadenas no dependen entre sí: corren todas a la vez. Con la base lejos
  // de las funciones, cada consulta en serie suma una ida y vuelta.
  const reservasDeHoy = async () => {
    const { data: slots } = await supabase.from("slots").select("id").in("cancha_id", canchaIds).eq("fecha", hoy);
    const ids = (slots ?? []).map((s) => s.id);
    if (!ids.length) return [];
    const { data } = await supabase
      .from("reservas")
      .select("id, estado, monto")
      .in("slot_id", ids)
      .in("estado", ["confirmada", "pendiente_validacion"]);
    return data ?? [];
  };
  const reservasDeAyer = async () => {
    const { data: slots } = await supabase.from("slots").select("id").in("cancha_id", canchaIds).eq("fecha", ayer);
    const ids = (slots ?? []).map((s) => s.id);
    if (!ids.length) return { huboHorarios: false, cantidad: 0 };
    const { data } = await supabase
      .from("reservas")
      .select("id")
      .in("slot_id", ids)
      .in("estado", ["confirmada", "pendiente_validacion"]);
    return { huboHorarios: true, cantidad: (data ?? []).length };
  };
  const partidosFuturos = async () => {
    const { data: slots } = await supabase
      .from("slots")
      .select("id, cancha_id, fecha, hora_inicio")
      .in("cancha_id", canchaIds)
      .gte("fecha", hoy);
    const ids = (slots ?? []).map((s) => s.id);
    if (!ids.length) return { slots: slots ?? [], reservas: [], futboleros: [] };
    const { data: reservas } = await supabase
      .from("reservas")
      .select("id, monto, slot_id, futbolero_id, cliente_nombre")
      .in("slot_id", ids)
      .eq("estado", "confirmada");
    const futboleroIds = idsDeFutboleros(reservas ?? []);
    const { data: futboleros } = futboleroIds.length
      ? await supabase.from("usuarios").select("id, nombre").in("id", futboleroIds)
      : { data: [] };
    return { slots: slots ?? [], reservas: reservas ?? [], futboleros: futboleros ?? [] };
  };

  const [reservasHoyData, ayerDatos, { data: slotsSemana }, insights, pendientes, futuros] = await Promise.all([
    reservasDeHoy(),
    reservasDeAyer(),
    supabase.from("slots").select("id, cancha_id").in("cancha_id", canchaIds).gte("fecha", hoy).lte("fecha", finSemana),
    calcularInsights(supabase, canchaIds, 7),
    contarPendientes(supabase, adminId),
    partidosFuturos(),
  ]);

  const reservasHoy = (reservasHoyData ?? []).length;
  const ingresosHoy = (reservasHoyData ?? [])
    .filter((r) => r.estado === "confirmada")
    .reduce((suma, r) => suma + r.monto, 0);

  // "solo si ayer hay datos": se toma como proxy si existían horarios
  // cargados ayer — sin eso no hay base real de comparación (podría ser
  // simplemente que la cancha no operaba ese día).
  const reservasHoyDeltaAyer = ayerDatos.huboHorarios ? reservasHoy - ayerDatos.cantidad : null;

  const horariosSemanaPorCancha: Record<string, number> = {};
  for (const slot of slotsSemana ?? []) {
    horariosSemanaPorCancha[slot.cancha_id] = (horariosSemanaPorCancha[slot.cancha_id] ?? 0) + 1;
  }

  // Próximos partidos: hasta 5 reservas confirmadas con fecha >= hoy. Se
  // arma con consultas separadas (no embeds de PostgREST) para mantener el
  // mismo patrón manual que el resto del código con este cliente tipado.
  const slotFuturoPorId = new Map(futuros.slots.map((s) => [s.id, s]));
  const futboleroPorId = new Map(futuros.futboleros.map((f) => [f.id, f.nombre]));

  const proximosPartidos: ProximoPartido[] = futuros.reservas
    .flatMap((reserva) => {
      const slot = slotFuturoPorId.get(reserva.slot_id);
      if (!slot || yaEmpezoCR(slot.fecha, slot.hora_inicio)) return [];
      return [
        {
          reservaId: reserva.id,
          futboleroNombre: nombreCliente(reserva, futboleroPorId),
          canchaId: slot.cancha_id,
          fecha: slot.fecha,
          horaInicio: slot.hora_inicio,
          monto: reserva.monto,
        },
      ];
    })
    .sort((a, b) => (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio))
    .slice(0, 5);

  return {
    reservasHoy,
    reservasHoyDeltaAyer,
    ingresosHoy,
    ocupacionSemana: insights.ocupacionPct,
    rating: insights.ratingPromedio,
    totalCalificaciones: insights.totalCalificaciones,
    horariosSemanaPorCancha,
    proximosPartidos,
    pendientes,
  };
}
