/**
 * Día que el selector de horarios muestra al abrir: el primero de `dias` con
 * algún horario disponible. Si no hay ninguno, el primero (hoy).
 */
export function primerDiaConLugar(dias: string[], slots: { fecha: string; estado: string }[]): string {
  const conLugar = new Set(slots.filter((s) => s.estado === "disponible").map((s) => s.fecha));
  return dias.find((d) => conLugar.has(d)) ?? dias[0];
}
