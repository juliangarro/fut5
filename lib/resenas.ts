/** El horario terminó si su fin (fecha + hora_fin, hora de Costa Rica) ya pasó. */
export function horarioTerminado(fecha: string, horaFin: string, ahora = new Date()): boolean {
  const fin = new Date(`${fecha}T${horaFin.slice(0, 8).padEnd(8, ":00")}-06:00`);
  return fin.getTime() < ahora.getTime();
}

export function validarResena(formData: FormData): { puntaje: number; comentario: string | null } | { error: string } {
  const puntaje = Number(formData.get("puntaje"));
  const comentario = String(formData.get("comentario") ?? "").trim();
  if (!Number.isInteger(puntaje) || puntaje < 1 || puntaje > 5) return { error: "Elegí de 1 a 5 estrellas." };
  if (comentario.length > 500) return { error: "El comentario puede tener hasta 500 caracteres." };
  return { puntaje, comentario: comentario || null };
}
