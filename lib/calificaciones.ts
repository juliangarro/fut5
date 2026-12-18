import type { EstadoReserva } from "@/lib/types/database";

/**
 * Calificar cancha (roadmap Fase 2 #2): solo reservas confirmadas de un día
 * anterior a hoy (hora CR, `hoyCR()`), una vez por reserva. La policy RLS
 * `calificaciones_insert_propia` exige lo mismo con `current_date` (UTC),
 * que es igual o más permisivo — esta regla es la que manda en la UI.
 *
 * Solo puntaje por ahora: los comentarios de texto esperan la decisión de
 * moderación (P3 en odd/tasks/fases-1-2-roadmap.md).
 */
export function puedeCalificar(reserva: { estado: EstadoReserva; fecha: string }, hoy: string): boolean {
  return reserva.estado === "confirmada" && reserva.fecha < hoy;
}

/** Puntaje entero 1-5, o null si no es válido. */
export function validarPuntaje(valor: unknown): number | null {
  const n = typeof valor === "string" ? Number(valor) : valor;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}
