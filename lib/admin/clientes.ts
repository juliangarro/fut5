import { sumarDiasCR } from "@/lib/fecha";

export type ClienteResumen = {
  clave: string;
  futbolero_id: string | null;
  nombre: string;
  telefono: string | null;
  manual: boolean;
  confirmadas: number;
  ausencias: number;
  monto_total: number;
  primera_fecha: string;
  ultima_fecha: string;
};

/**
 * Dueño #5: clientes que venían seguido y dejaron de venir. "Seguido" = al
 * menos 2 reservas confirmadas; "dejaron" = la última fue hace más de 14
 * días (y menos de 90, para no arrastrar clientes de hace meses).
 */
export function clientesQueDejaronDeVenir(clientes: ClienteResumen[], hoyISO: string, dias = 14): ClienteResumen[] {
  const corte = sumarDiasCR(hoyISO, -dias);
  const limite = sumarDiasCR(hoyISO, -90);
  return clientes
    .filter((c) => c.confirmadas >= 2 && c.ultima_fecha < corte && c.ultima_fecha >= limite)
    .sort((a, b) => b.confirmadas - a.confirmadas);
}

/** Porcentaje de ausencias sobre reservas confirmadas ya jugadas, o null sin datos. */
export function tasaAusencia(c: Pick<ClienteResumen, "confirmadas" | "ausencias">): number | null {
  return c.confirmadas > 0 ? Math.round((c.ausencias / c.confirmadas) * 100) : null;
}
