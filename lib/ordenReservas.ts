type ConPartido = { fecha: string; horaInicio: string; activa: boolean };

const clave = (r: ConPartido) => `${r.fecha} ${r.horaInicio}`;

/**
 * Separa las reservas del futbolero en activas y pasadas, ordenadas por la
 * fecha del partido: las activas del más cercano al más lejano y las pasadas
 * del más reciente al más viejo. Ordenar por cuándo se creó la reserva
 * mezclaba los días.
 */
export function separarPorPartido<T extends ConPartido>(reservas: T[]): { activas: T[]; pasadas: T[] } {
  const activas = reservas.filter((r) => r.activa).sort((a, b) => clave(a).localeCompare(clave(b)));
  const pasadas = reservas.filter((r) => !r.activa).sort((a, b) => clave(b).localeCompare(clave(a)));
  return { activas, pasadas };
}
