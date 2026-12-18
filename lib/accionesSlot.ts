import type { EstadoSlot } from "@/lib/types/database";

/**
 * Qué puede hacer el AdminCancha con un Slot según su estado (roadmap Fase 1
 * #2). `retenido`/`reservado` los maneja la máquina de estados de Reserva
 * (triggers) — tocarlos a mano rompería una reserva en curso. Eliminar además
 * exige que el Slot nunca haya tenido reservas (lo verifica la server action:
 * `reservas.slot_id` es `on delete restrict`).
 */
export function accionesDeSlot(estado: EstadoSlot) {
  return {
    bloquear: estado === "disponible",
    desbloquear: estado === "bloqueado",
    eliminar: estado === "disponible" || estado === "bloqueado",
  };
}
