export const DIAS_SEMANA = [
  { valor: 1, corto: "Lun", largo: "lunes" },
  { valor: 2, corto: "Mar", largo: "martes" },
  { valor: 3, corto: "Mié", largo: "miércoles" },
  { valor: 4, corto: "Jue", largo: "jueves" },
  { valor: 5, corto: "Vie", largo: "viernes" },
  { valor: 6, corto: "Sáb", largo: "sábado" },
  { valor: 0, corto: "Dom", largo: "domingo" },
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

  if (dias.length === 0) return { error: "Elegí los días." };
  if (!/^\d{2}:\d{2}$/.test(horaInicio) || !/^\d{2}:\d{2}$/.test(horaFin)) return { error: "Elegí las horas." };
  if (horaFin <= horaInicio) return { error: "“Hasta” tiene que ser después de “Desde”." };
  if (!Number.isInteger(duracion) || duracion < 30 || duracion > 240) return { error: "Elegí cuánto dura cada partido." };
  if (minutos(horaFin) - minutos(horaInicio) < duracion) return { error: "Entre “Desde” y “Hasta” no cabe ni un partido." };
  if (!Number.isFinite(precio) || precio <= 0) return { error: "Escribí el precio." };

  return { datos: { dias_semana: dias.sort(), hora_inicio: horaInicio, hora_fin: horaFin, duracion_bloque_minutos: duracion, precio } };
}

function minutos(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** "Lunes a viernes", "Sábado y domingo", "Lunes, miércoles y viernes". */
export function describirDias(dias: number[]): string {
  if (dias.length === 7) return "Todos los días";
  const elegidos = DIAS_SEMANA.map((d, i) => ({ ...d, i })).filter((d) => dias.includes(d.valor));
  const nombres = elegidos.map((d) => d.largo as string);
  const seguidos = elegidos.length > 2 && elegidos.at(-1)!.i - elegidos[0].i === elegidos.length - 1;
  const texto = seguidos
    ? `${nombres[0]} a ${nombres.at(-1)}`
    : nombres.length > 1
      ? `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`
      : (nombres[0] ?? "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
