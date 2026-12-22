/**
 * Formatos centralizados (D9, plan-rediseno-dale-cancha.md). `toLocaleString("es-CR")`
 * devuelve "14 000" (espacio) y "septiembre"; el diseño usa "14.000" (punto de
 * miles) y "setiembre" (uso local costarricense). Todo en America/Costa_Rica.
 */

const ZONA_CR = "America/Costa_Rica";

/** "₡14.000" — sin decimales, punto de miles. */
export function formatearColones(monto: number): string {
  const numero = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 }).format(monto);
  return `₡${numero}`;
}

/**
 * "martes 16 de setiembre" a partir de una fecha YYYY-MM-DD (interpretada como
 * fecha civil, no como instante) o de un timestamp completo / Date.
 * Un `new Date("2026-09-20")` se interpreta como medianoche UTC, que en hora
 * de Costa Rica (UTC-6) es la tarde del día anterior — mismo bug que D11, acá
 * evitado anclando las fechas YYYY-MM-DD al mediodía UTC.
 */
export function formatearFechaLarga(fecha: string | Date): string {
  const esSoloFecha = typeof fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fecha);
  const d = esSoloFecha
    ? new Date(`${fecha}T12:00:00Z`)
    : typeof fecha === "string"
      ? new Date(fecha)
      : fecha;
  const partes = new Intl.DateTimeFormat("es-CR", {
    timeZone: ZONA_CR,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).formatToParts(d);

  const dia = partes.find((p) => p.type === "weekday")?.value ?? "";
  const numero = partes.find((p) => p.type === "day")?.value ?? "";
  const mes = corregirMes(partes.find((p) => p.type === "month")?.value ?? "");

  return `${dia} ${numero} de ${mes}`;
}

/** "sáb 20" — día corto y número, con "hoy" y "mañana" relativos si aplica. */
export function formatearDiaCorto(fechaISO: string, hoyISO: string): string {
  if (fechaISO === hoyISO) return "hoy";
  const manianaISO = sumarUnDiaISO(hoyISO);
  if (fechaISO === manianaISO) return "mañana";

  const d = new Date(`${fechaISO}T12:00:00`);
  // Fechas pasadas o a más de 13 días: sin el mes, "sáb 28" no dice de
  // cuándo es (historial de clientes, "Cliente desde"). El año solo va si la
  // fecha es de otro año y está a más de ~6 meses: en una misma lista de
  // horarios que cruza el año, todas las fechas se leen igual ("vie 1 ene",
  // "dom 3 ene") en vez de poner el año desde el día 14 en adelante.
  const dias = Math.round((Date.parse(`${fechaISO}T12:00:00Z`) - Date.parse(`${hoyISO}T12:00:00Z`)) / 86_400_000);
  const otroAnio = fechaISO.slice(0, 4) !== hoyISO.slice(0, 4);
  const lejos = dias < 0 || dias > 13;
  const conMes = lejos || otroAnio;
  const conAnio = otroAnio && Math.abs(dias) > 180;
  const partes = new Intl.DateTimeFormat("es-CR", {
    timeZone: ZONA_CR,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(d);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    (partes.find((p) => p.type === tipo)?.value ?? "").replace(".", "");
  let texto = `${valor("weekday")} ${valor("day")}`;
  if (conMes || conAnio) texto += ` ${valor("month")}`;
  if (conAnio) texto += ` ${valor("year")}`;
  return texto;
}

// Espacio duro: "p.m." nunca queda solo en el renglón siguiente.
const ESPACIO = "\u00a0";

/** Las dos partes de una hora en 12 h: "18:00:00" → { hora: "6:00", periodo: "p.m." }. */
export function partesHora(horaISO: string): { hora: string; periodo: "a.m." | "p.m." } {
  const [h, minutos] = horaISO.split(":");
  const h24 = Number(h) % 24;
  return { hora: `${h24 % 12 || 12}:${minutos}`, periodo: h24 < 12 ? "a.m." : "p.m." };
}

/**
 * "6:00 p.m." a partir de "18:00:00" o "18:00". Solo para mostrar: lo que se
 * guarda, se compara o se manda en un formulario sigue en 24 h.
 */
export function formatearHora(horaISO: string): string {
  const { hora, periodo } = partesHora(horaISO);
  return `${hora}${ESPACIO}${periodo}`;
}

/** "6 p.m." a partir de 18, para los gráficos por hora. */
export function formatearHoraCorta(hora24: number): string {
  return formatearHora(`${hora24}:00`).replace(":00", "");
}

/** "6:00 p.m." a partir de 18, para las franjas de Estadísticas. */
export function formatearHoraEnPunto(hora24: number): string {
  return formatearHora(`${hora24}:00`);
}

/** Con su artículo: "la 1:30 p.m.", "las 6:00 p.m.". */
export function conArticulo(horaFormateada: string): string {
  return `${horaFormateada.startsWith("1:") ? "la" : "las"} ${horaFormateada}`;
}

/** Cierra la oración sin duplicar el punto de "p.m.". */
export function conPunto(texto: string): string {
  return texto.endsWith(".") ? texto : `${texto}.`;
}

/**
 * "6:00 p.m." a partir de un timestamp completo (`expira_at`, `comprobante_subido_at`),
 * convertido a hora de Costa Rica. Nunca usar `new Date(...).toLocaleTimeString()`
 * sin `timeZone` acá: el runtime del servidor no está en UTC-6, mismo bug que D11.
 */
export function formatearHoraDeTimestamp(timestamp: string): string {
  return formatearHora(
    new Intl.DateTimeFormat("es-CR", {
      timeZone: ZONA_CR,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(timestamp))
  );
}

/** "6:00–7:00 p.m."; si cruza el mediodía, "11:00 a.m.–12:00 p.m.". */
export function formatearRangoHoras(horaInicio: string, horaFin: string): string {
  const inicio = partesHora(horaInicio);
  const mismoPeriodo = inicio.periodo === partesHora(horaFin).periodo;
  return `${mismoPeriodo ? inicio.hora : formatearHora(horaInicio)}–${formatearHora(horaFin)}`;
}

/** Los avisos guardados antes del cambio a 12 h traen "18:00–19:00" en el texto. */
export function horasDeAvisoEn12h(texto: string): string {
  return texto.replace(
    /\b((?:[01]\d|2[0-3]):[0-5]\d) ?– ?((?:[01]\d|2[0-3]):[0-5]\d)\b(?!\s[ap]\.m)(\.?)/g,
    (_, inicio: string, fin: string) => formatearRangoHoras(inicio, fin)
  );
}

/** Iniciales para el Avatar: "Julián Garro" -> "JG". Máximo 2 letras. */
export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

// Intl.DateTimeFormat("es-CR") devuelve "septiembre"; el uso local costarricense
// (y el diseño) dicen "setiembre". Mismo caso para "sept." si algún día se usa short.
function corregirMes(mes: string): string {
  return mes.replace(/^septiembre$/i, "setiembre");
}

function sumarUnDiaISO(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.split("-").map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia, 12));
  fecha.setUTCDate(fecha.getUTCDate() + 1);
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_CR }).format(fecha);
}

/** "hoy" → "Hoy", para títulos de sección hechos con formatearDiaCorto. */
export function primeraMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Puntaje promedio con coma decimal, como se escribe en Costa Rica: 4.5 → "4,5". */
export function formatearPuntaje(puntaje: number): string {
  return puntaje.toFixed(1).replace(".", ",");
}

/** Estado de un horario dicho para el dueño ("Libre", "Apartado"…), nunca el valor crudo de la base. */
export function etiquetaEstadoSlot(estado: string): string {
  switch (estado) {
    case "disponible":
      return "Libre";
    case "retenido":
      return "Apartado";
    case "reservado":
      return "Reservado";
    case "bloqueado":
      return "Bloqueado";
    default:
      return estado;
  }
}
