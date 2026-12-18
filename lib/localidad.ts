export const PROVINCIAS = [
  "San José",
  "Alajuela",
  "Cartago",
  "Heredia",
  "Guanacaste",
  "Puntarenas",
  "Limón",
] as const;
export type Provincia = (typeof PROVINCIAS)[number];

/** Lee provincia y cantón de un formulario. Ambos son opcionales, pero el cantón exige provincia. */
export function leerLocalidad(formData: FormData):
  | { provincia: Provincia | null; canton: string | null }
  | { error: string } {
  const provincia = String(formData.get("provincia") ?? "").trim();
  const canton = String(formData.get("canton") ?? "").trim().replace(/\s+/g, " ");
  if (provincia && !PROVINCIAS.includes(provincia as Provincia)) return { error: "Provincia inválida." };
  if (canton && !provincia) return { error: "Elegí la provincia del cantón." };
  if (canton && (canton.length < 2 || canton.length > 60)) return { error: "El cantón debe tener entre 2 y 60 caracteres." };
  return { provincia: (provincia || null) as Provincia | null, canton: canton || null };
}
