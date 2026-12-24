/** El primero de `dias` con alguna hora libre. Si no hay ninguno, el primero (hoy). */
export function primerDiaConLugar(dias: string[], libres: { fecha: string }[]): string {
  const conLugar = new Set(libres.map((s) => s.fecha));
  return dias.find((d) => conLugar.has(d)) ?? dias[0];
}
