// "+50688882222" o "88882222" → "8888 2222". Lo que no sea un número de
// Costa Rica de 8 dígitos se muestra tal cual.
export function formatearTelefono(tel: string | null | undefined): string {
  if (!tel) return "";
  const digitos = tel.replace(/\D/g, "").replace(/^506(?=\d{8}$)/, "");
  return /^\d{8}$/.test(digitos) ? `${digitos.slice(0, 4)} ${digitos.slice(4)}` : tel;
}
