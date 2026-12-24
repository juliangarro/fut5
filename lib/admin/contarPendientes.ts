import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";
import type { PorRevisar } from "@/lib/admin/avisosDueno";

/**
 * Pagos por revisar en todas las canchas de un dueño: comprobantes de reservas
 * y aportes de cobros grupales, lo mismo que lista /admin/validaciones. Lo usan
 * el globito del menú y el aviso de Inicio.
 */
export async function contarPendientes(supabase: SupabaseClient<Database>, adminId: string): Promise<number> {
  const { data: canchas } = await supabase.from("canchas").select("id").eq("admin_id", adminId);
  const canchaIds = (canchas ?? []).map((c) => c.id);
  if (canchaIds.length === 0) return 0;

  const { data: slots } = await supabase.from("slots").select("id").in("cancha_id", canchaIds);
  const slotIds = (slots ?? []).map((s) => s.id);
  if (slotIds.length === 0) return 0;

  const [{ count: reservas }, { data: grupales }] = await Promise.all([
    supabase
      .from("reservas")
      .select("id", { count: "exact", head: true })
      .eq("estado", "pendiente_validacion")
      .in("slot_id", slotIds),
    supabase.from("reservas").select("id").eq("modo_cobro", "grupal").in("estado", ["creada", "confirmada"]).in("slot_id", slotIds),
  ]);
  if (!grupales?.length) return reservas ?? 0;

  const { count: aportes } = await supabase
    .from("aportes")
    .select("id", { count: "exact", head: true })
    .eq("estado", "comprobante_subido")
    .in("reserva_id", grupales.map((r) => r.id));
  return (reservas ?? 0) + (aportes ?? 0);
}

/** Reservas con comprobante por revisar, para saber qué avisos ya se atendieron. */
export async function reservasPorRevisar(supabase: SupabaseClient<Database>, adminId: string): Promise<PorRevisar[]> {
  const { data: canchas } = await supabase.from("canchas").select("id").eq("admin_id", adminId);
  if (!canchas?.length) return [];
  const { data: slots } = await supabase.from("slots").select("id").in("cancha_id", canchas.map((c) => c.id));
  if (!slots?.length) return [];
  const { data } = await supabase
    .from("reservas")
    .select("id, comprobante_subido_at")
    .eq("estado", "pendiente_validacion")
    .in("slot_id", slots.map((s) => s.id));
  return (data ?? []).map((r) => ({ reservaId: r.id, subidoAt: r.comprobante_subido_at }));
}
