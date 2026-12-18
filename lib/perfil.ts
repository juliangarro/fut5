import type { Posicion, VisibilidadPerfil } from "@/lib/types/database";

export const POSICIONES: { valor: Posicion; etiqueta: string }[] = [
  { valor: "portero", etiqueta: "Portero" },
  { valor: "defensa", etiqueta: "Defensa" },
  { valor: "medio", etiqueta: "Medio" },
  { valor: "delantero", etiqueta: "Delantero" },
  { valor: "cualquiera", etiqueta: "Donde haga falta" },
];

export function etiquetaPosicion(p: Posicion | null | undefined): string | null {
  return POSICIONES.find((x) => x.valor === p)?.etiqueta ?? null;
}

export type DatosPerfil = {
  nombre: string;
  telefono: string | null;
  posicion: Posicion | null;
  visibilidad_perfil: VisibilidadPerfil;
  avisos_por_correo: boolean;
};

/** Valida el formulario de perfil. Devuelve los datos limpios o un mensaje de error. */
export function validarPerfil(formData: FormData): { datos: DatosPerfil } | { error: string } {
  const nombre = String(formData.get("nombre") ?? "").trim();
  const telefonoCrudo = String(formData.get("telefono") ?? "").replace(/[\s-]/g, "");
  const posicion = String(formData.get("posicion") ?? "");
  const visibilidad = String(formData.get("visibilidad_perfil") ?? "amigos");

  if (nombre.length < 2 || nombre.length > 80) return { error: "El nombre debe tener entre 2 y 80 caracteres." };
  if (telefonoCrudo && !/^(\+506)?\d{8}$/.test(telefonoCrudo)) {
    return { error: "El teléfono debe tener 8 dígitos (con o sin +506)." };
  }
  if (posicion && !POSICIONES.some((p) => p.valor === posicion)) return { error: "Posición inválida." };
  if (visibilidad !== "publico" && visibilidad !== "amigos") return { error: "Privacidad inválida." };

  return {
    datos: {
      nombre,
      telefono: telefonoCrudo || null,
      posicion: (posicion || null) as Posicion | null,
      visibilidad_perfil: visibilidad,
      avisos_por_correo: formData.get("avisos_por_correo") === "on",
    },
  };
}
