export type AvisoDueno = { id: string; titulo: string; cuerpo: string; url: string | null; created_at: string; leida_at: string | null; nota?: string };

/** Reservas con comprobante todavía por revisar. */
export type PorRevisar = { reservaId: string; subidoAt: string | null };

const PAGOS = "/admin/validaciones";

/**
 * Los avisos de pago dicen si ya se revisaron: antes un pago resuelto seguía
 * diciendo "Comprobante por validar" para siempre. Se deduce de la cola actual,
 * sin guardar nada. Los avisos viejos no traen la reserva en la dirección: ahí
 * se compara con el pago pendiente más antiguo.
 */
export function avisosDelDueno(avisos: AvisoDueno[], porRevisar: PorRevisar[]): AvisoDueno[] {
  const ids = new Set(porRevisar.map((p) => p.reservaId));
  const masViejo = Math.min(...porRevisar.map((p) => (p.subidoAt ? Date.parse(p.subidoAt) : 0)));
  return avisos.map((a) => {
    if (!a.url?.startsWith(PAGOS)) return a;
    const reservaId = new URLSearchParams(a.url.split("?")[1]).get("reserva");
    // Sin pendientes, masViejo es Infinity y todos quedan revisados.
    const pendiente = reservaId ? ids.has(reservaId) : Date.parse(a.created_at) >= masViejo;
    return {
      ...a,
      titulo: "Llegó un pago",
      cuerpo: a.cuerpo.replace(/ (El horario queda apartado|Revisalo para confirmar|Revisalo antes de que venza).*$/, ""),
      url: pendiente ? a.url : null,
      nota: pendiente ? "Por revisar" : "Ya revisado",
    };
  });
}
