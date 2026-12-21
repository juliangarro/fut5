/** IDs de futboleros con cuenta en un conjunto de reservas (las manuales no tienen). Sin repetir. */
export function idsDeFutboleros(reservas: { futbolero_id: string | null }[]): string[] {
  return [...new Set(reservas.map((r) => r.futbolero_id).filter((id): id is string => Boolean(id)))];
}

/** Nombre a mostrar del cliente de una reserva: el jugador con cuenta, o el cliente cargado a mano. */
export function nombreCliente(
  reserva: { futbolero_id: string | null; cliente_nombre?: string | null },
  nombrePorId: Map<string, string>
): string {
  if (reserva.futbolero_id) return nombrePorId.get(reserva.futbolero_id) ?? "Jugador";
  return reserva.cliente_nombre ? `${reserva.cliente_nombre} (manual)` : "Cliente manual";
}
