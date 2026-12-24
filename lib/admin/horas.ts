import { sumarDiasCR } from "@/lib/fecha";
import type { Asistencia, EstadoReserva, EstadoSlot } from "@/lib/types/database";

/** Una hora de la agenda del dueño, con su reserva activa si la tiene. */
export type HoraAgenda = {
  slotId: string;
  canchaId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  precio: number;
  estado: EstadoSlot;
  /** Calculado en el servidor, en hora de Costa Rica. */
  empezo: boolean;
  reserva: {
    id: string;
    cliente: string;
    telefono: string | null;
    estado: EstadoReserva;
    monto: number;
    manual: boolean;
    asistencia: Asistencia | null;
  } | null;
};

/** Días de la tira: ayer (para marcar quién llegó), hoy y los 6 siguientes. */
export function diasDeLaTira(hoy: string): string[] {
  return Array.from({ length: 8 }, (_, i) => sumarDiasCR(hoy, i - 1));
}

/** "Ayer", "Hoy" o "Mié", y el número del día. */
export function etiquetaDia(fecha: string, hoy: string): { dia: string; num: string } {
  const num = String(Number(fecha.slice(8, 10)));
  if (fecha === hoy) return { dia: "Hoy", num };
  if (fecha === sumarDiasCR(hoy, -1)) return { dia: "Ayer", num };
  const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  return { dia: DIAS[new Date(`${fecha}T12:00:00Z`).getUTCDay()], num };
}

export function esFechaValida(texto: string | null | undefined): texto is string {
  if (!texto || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const d = new Date(`${texto}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

/** La agenda se abre hasta un año para atrás o para adelante. */
export function enRangoDeAgenda(fecha: string, hoy: string): boolean {
  return fecha >= sumarDiasCR(hoy, -365) && fecha <= sumarDiasCR(hoy, 365);
}

/**
 * Lo que el dueño ve de un día: las horas que ya pasaron sin reserva no
 * sirven para nada, así que no se muestran.
 */
export function horasVisibles(horas: HoraAgenda[], canchaId: string, fecha: string): HoraAgenda[] {
  return horas
    .filter((h) => h.canchaId === canchaId && h.fecha === fecha && (!h.empezo || h.reserva))
    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
}

/** Dirección de la agenda con esa hora ya abierta. */
export function rutaDeHora(h: { fecha: string; canchaId: string; horaInicio: string }): string {
  return `/admin/agenda?${new URLSearchParams({ dia: h.fecha, cancha: h.canchaId, hora: h.horaInicio.slice(0, 5) })}`;
}

/** Horas en punto y medias, "05:00" a "23:30", para los selectores. */
export const HORAS_DEL_DIA: string[] = Array.from({ length: 38 }, (_, i) => aHora(5 * 60 + i * 30));

export const DURACIONES = [
  { minutos: 60, texto: "1 hora" },
  { minutos: 90, texto: "1 hora y media" },
  { minutos: 120, texto: "2 horas" },
] as const;

export function textoDuracion(minutos: number): string {
  return DURACIONES.find((d) => d.minutos === minutos)?.texto ?? `${minutos} minutos`;
}

/** Hora de fin, o null si el partido pasaría de la medianoche. */
export function sumarMinutos(hora: string, minutos: number): string | null {
  const [h, m] = hora.split(":").map(Number);
  const total = h * 60 + m + minutos;
  return total < 24 * 60 ? aHora(total) : null;
}

function aHora(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

/** Lo que muestra Inicio: partidos confirmados de hoy, lo que suman y, si no hay, el siguiente. */
export function partidosDeInicio(horas: HoraAgenda[], hoy: string) {
  const confirmados = horas
    .filter((h) => h.reserva?.estado === "confirmada")
    .sort((a, b) => `${a.fecha}${a.horaInicio}`.localeCompare(`${b.fecha}${b.horaInicio}`));
  const deHoy = confirmados.filter((h) => h.fecha === hoy);
  return {
    deHoy,
    entranHoy: deHoy.reduce((suma, h) => suma + (h.reserva?.monto ?? 0), 0),
    proximo: confirmados.find((h) => h.fecha > hoy),
  };
}
