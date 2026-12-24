export type Franja = "manana" | "tarde" | "noche";

export const ETIQUETA_FRANJA: Record<Franja, string> = {
  manana: "Mañana",
  tarde: "Tarde",
  noche: "Noche",
};

/** Mañana: antes de las 12:00. Tarde: 12:00-17:59. Noche: desde las 18:00. */
export function franjaDeHora(horaInicio: string): Franja {
  const hora = Number(horaInicio.slice(0, 2));
  if (hora < 12) return "manana";
  if (hora < 18) return "tarde";
  return "noche";
}
