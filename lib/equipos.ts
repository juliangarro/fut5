export function validarEquipo(formData: FormData): { nombre: string; descripcion: string | null } | { error: string } {
  const nombre = String(formData.get("nombre") ?? "").trim();
  const descripcion = String(formData.get("descripcion") ?? "").trim();
  if (nombre.length < 2 || nombre.length > 50) return { error: "El nombre debe tener entre 2 y 50 caracteres." };
  if (descripcion.length > 300) return { error: "La descripción puede tener hasta 300 caracteres." };
  return { nombre, descripcion: descripcion || null };
}

/** Para no armar rutas con lo que venga en la dirección. */
export function esUuid(texto: unknown): texto is string {
  return typeof texto === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(texto);
}

/** Cuántos faltan para completar el cupo; nunca negativo. */
export function faltan(cupo: number, van: number): number {
  return Math.max(0, cupo - van);
}

/** Enlace de WhatsApp con el texto ya escrito (jugador #N3). No necesita la API de WhatsApp. */
export function enlaceWhatsApp(texto: string): string {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}

export function textoInvitacion(nombreEquipo: string, url: string): string {
  return `¡Unite a ${nombreEquipo} en Dale Cancha! ${url}`;
}

/**
 * Resumen de asistencia de un partido. Antes de jugarse: "Van 3 de 10 ·
 * faltan 7". Ya jugado no tiene sentido "faltan": se muestra cuántos
 * confirmaron ir.
 */
export function resumenAsistencia(cupo: number, van: number, yaSeJugo: boolean): string {
  if (yaSeJugo) return `Confirmaron ${van} de ${cupo}`;
  const f = faltan(cupo, van);
  return `Van ${van} de ${cupo}${f > 0 ? ` · faltan ${f}` : " · ¡completos!"}`;
}
