export const DIAS_SEMANA = [
  { valor: 1, corto: "Lun" },
  { valor: 2, corto: "Mar" },
  { valor: 3, corto: "Mié" },
  { valor: 4, corto: "Jue" },
  { valor: 5, corto: "Vie" },
  { valor: 6, corto: "Sáb" },
  { valor: 0, corto: "Dom" },
] as const;

export type DatosRegla = {
  dias_semana: number[];
  hora_inicio: string;
  hora_fin: string;
  duracion_bloque_minutos: number;
  precio: number;
};

export function validarRegla(formData: FormData): { datos: DatosRegla } | { error: string } {
  const dias = [...new Set(formData.getAll("dias").map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  const horaInicio = String(formData.get("hora_inicio") ?? "");
  const horaFin = String(formData.get("hora_fin") ?? "");
  const duracion = Number(formData.get("duracion"));
  const precio = Number(formData.get("precio"));

  if (dias.length === 0) return { error: "Elegí al menos un día." };
  if (!/^\d{2}:\d{2}$/.test(horaInicio) || !/^\d{2}:\d{2}$/.test(horaFin)) return { error: "Horas inválidas." };
  if (horaFin <= horaInicio) return { error: "La hora de fin debe ser posterior a la de inicio." };
  if (!Number.isInteger(duracion) || duracion < 30 || duracion > 240) return { error: "Cada horario dura entre 30 y 240 minutos." };
  if (minutos(horaFin) - minutos(horaInicio) < duracion) return { error: "La franja es más corta que un horario." };
  if (!Number.isFinite(precio) || precio <= 0) return { error: "Precio inválido." };

  return { datos: { dias_semana: dias.sort(), hora_inicio: horaInicio, hora_fin: horaFin, duracion_bloque_minutos: duracion, precio } };
}

function minutos(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** "Lun, Mié, Vie" en el orden de la semana (lunes primero). */
export function describirDias(dias: number[]): string {
  if (dias.length === 7) return "Todos los días";
  return DIAS_SEMANA.filter((d) => dias.includes(d.valor))
    .map((d) => d.corto)
    .join(", ");
}
