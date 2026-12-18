/**
 * Reglas de horario recurrentes (SPEC.md 3.2.2, roadmap Fase 1 #1): una regla
 * ("lunes y miércoles de 18 a 22h, bloques de 60 min, ₡15.000") se expande a
 * Slots concretos hacia adelante. Lógica pura y sin I/O para poder testearla;
 * quién inserta los Slots (server action al crear la regla, cron diario para
 * extender el horizonte) vive en `lib/admin/generarSlots.ts`.
 *
 * Fechas siempre como YYYY-MM-DD en hora de Costa Rica (ver lib/fecha.ts).
 */
import { sumarDiasCR } from "@/lib/fecha";

/** Días hacia adelante que se mantienen generados — igual que lo que ve el Futbolero. */
export const HORIZONTE_DIAS = 14;

export const DURACIONES_PERMITIDAS = [60, 90, 120] as const;

export const DIAS_SEMANA = [
  { valor: 1, corto: "Lun" },
  { valor: 2, corto: "Mar" },
  { valor: 3, corto: "Mié" },
  { valor: 4, corto: "Jue" },
  { valor: 5, corto: "Vie" },
  { valor: 6, corto: "Sáb" },
  { valor: 0, corto: "Dom" },
] as const;

/** "Lun, Mié, Vie" / "Todos los días" / "Lun a Vie", en el orden lunes→domingo. */
export function describirDias(dias: number[]): string {
  const presentes = DIAS_SEMANA.filter((d) => dias.includes(d.valor));
  if (presentes.length === 7) return "Todos los días";
  const laborales = [1, 2, 3, 4, 5];
  if (presentes.length === 5 && laborales.every((d) => dias.includes(d))) return "Lun a Vie";
  return presentes.map((d) => d.corto).join(", ");
}

export type ReglaParaGenerar = {
  id: string;
  cancha_id: string;
  dias_semana: number[]; // 0=domingo .. 6=sábado (igual que la columna)
  hora_inicio: string; // "HH:MM" o "HH:MM:SS" (Postgres `time`)
  hora_fin: string;
  duracion_bloque_minutos: number;
  precio: number;
};

export type SlotGenerado = {
  cancha_id: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  precio: number;
  regla_recurrente_id: string;
};

function aMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

function aHora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Día de la semana de una fecha YYYY-MM-DD (0=domingo). No depende de la zona del server. */
export function diaSemana(fechaISO: string): number {
  const [anio, mes, dia] = fechaISO.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia, 12)).getUTCDay();
}

/** Bloques [inicio, fin) en minutos que entran completos en el rango de la regla. */
function bloquesDelDia(regla: Pick<ReglaParaGenerar, "hora_inicio" | "hora_fin" | "duracion_bloque_minutos">) {
  const inicio = aMinutos(regla.hora_inicio);
  const fin = aMinutos(regla.hora_fin);
  const bloques: Array<[number, number]> = [];
  for (let t = inicio; t + regla.duracion_bloque_minutos <= fin; t += regla.duracion_bloque_minutos) {
    bloques.push([t, t + regla.duracion_bloque_minutos]);
  }
  return bloques;
}

/**
 * Expande una regla a los Slots de `dias` días a partir de `desde` (incluido).
 * `ahora` ("HH:MM", hora CR) descarta los bloques de `desde` que ya empezaron.
 * No sabe qué Slots ya existen: el caller inserta con `ignoreDuplicates` sobre
 * `slots_unicidad (cancha_id, fecha, hora_inicio)` para no pisar nada.
 */
export function generarSlotsDeRegla(
  regla: ReglaParaGenerar,
  opciones: { desde: string; dias: number; ahora?: string }
): SlotGenerado[] {
  const bloques = bloquesDelDia(regla);
  const corteHoy = opciones.ahora ? aMinutos(opciones.ahora) : -1;
  const slots: SlotGenerado[] = [];

  for (let i = 0; i < opciones.dias; i++) {
    const fecha = sumarDiasCR(opciones.desde, i);
    if (!regla.dias_semana.includes(diaSemana(fecha))) continue;
    for (const [inicio, fin] of bloques) {
      if (i === 0 && inicio <= corteHoy) continue;
      slots.push({
        cancha_id: regla.cancha_id,
        fecha,
        hora_inicio: aHora(inicio),
        hora_fin: aHora(fin),
        precio: regla.precio,
        regla_recurrente_id: regla.id,
      });
    }
  }
  return slots;
}

export type ReglaValidada = {
  dias_semana: number[];
  hora_inicio: string;
  hora_fin: string;
  duracion_bloque_minutos: number;
  precio: number;
};

/** Valida y normaliza lo que llega del formulario de nueva regla. */
export function validarRegla(entrada: {
  dias: string[];
  hora_inicio: string;
  hora_fin: string;
  duracion: string;
  precio: string;
}): { error: string } | { regla: ReglaValidada } {
  const dias = [...new Set(entrada.dias.map(Number))]
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  if (dias.length === 0) return { error: "Elegí al menos un día de la semana." };

  const formatoHora = /^\d{2}:\d{2}$/;
  if (!formatoHora.test(entrada.hora_inicio) || !formatoHora.test(entrada.hora_fin)) {
    return { error: "Completá la hora de inicio y de fin." };
  }
  if (aMinutos(entrada.hora_fin) <= aMinutos(entrada.hora_inicio)) {
    return { error: "La hora de fin debe ser posterior a la de inicio." };
  }

  const duracion = Number(entrada.duracion);
  if (!(DURACIONES_PERMITIDAS as readonly number[]).includes(duracion)) {
    return { error: "Elegí una duración válida." };
  }
  if (aMinutos(entrada.hora_fin) - aMinutos(entrada.hora_inicio) < duracion) {
    return { error: "El rango horario no alcanza para un bloque completo." };
  }

  const precio = Number(entrada.precio);
  if (!Number.isFinite(precio) || precio <= 0) return { error: "Ingresá un precio válido." };

  return {
    regla: {
      dias_semana: dias,
      hora_inicio: entrada.hora_inicio,
      hora_fin: entrada.hora_fin,
      duracion_bloque_minutos: duracion,
      precio,
    },
  };
}
