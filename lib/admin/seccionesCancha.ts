export const SECCIONES_CANCHA = {
  fotos: "Fotos",
  sinpe: "Número SINPE",
  nombre: "Nombre y ubicación",
  descripcion: "Descripción y servicios",
} as const;

export type SeccionCancha = keyof typeof SECCIONES_CANCHA;

export function esSeccionCancha(texto: string): texto is SeccionCancha {
  return Object.hasOwn(SECCIONES_CANCHA, texto);
}
