// "+50688882222" o "88882222" → "8888 2222". Lo que no sea un número de
// Costa Rica de 8 dígitos se muestra tal cual.
export function formatearTelefono(tel: string | null | undefined): string {
  if (!tel) return "";
  const digitos = tel.replace(/\D/g, "").replace(/^506(?=\d{8}$)/, "");
  return /^\d{8}$/.test(digitos) ? `${digitos.slice(0, 4)} ${digitos.slice(4)}` : tel;
}

/**
 * Número SINPE Móvil válido: un celular de Costa Rica de 8 dígitos que
 * empieza con 6, 7 u 8, con o sin +506, espacios o guiones. Devuelve los 8
 * dígitos limpios o null. Sin esto una cancha podía quedar creada con "123"
 * y los jugadores no tendrían a dónde pagar.
 */
export function normalizarSinpe(texto: string): string | null {
  const digitos = texto.replace(/\D/g, "").replace(/^506(?=\d{8}$)/, "");
  return /^[678]\d{7}$/.test(digitos) ? digitos : null;
}

export const ERROR_SINPE = "El número SINPE Móvil debe ser un celular de 8 dígitos (por ejemplo 8888 8888).";

/** Teléfono de Costa Rica opcional: 8 dígitos con o sin +506. Devuelve los 8 dígitos o null si no sirve. */
export function normalizarTelefonoCR(texto: string): string | null {
  const digitos = texto.replace(/[\s-]/g, "").replace(/^\+?506(?=\d{8}$)/, "");
  return /^\d{8}$/.test(digitos) ? digitos : null;
}
