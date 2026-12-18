/**
 * Perfil editable (roadmap Fase 2 #3): nombre y teléfono. El teléfono se
 * guarda normalizado a los 8 dígitos de Costa Rica (sin +506, espacios ni
 * guiones) para que sirva tal cual para SINPE/WhatsApp más adelante.
 */
export function validarPerfil(entrada: {
  nombre: string;
  telefono: string;
}): { error: string } | { perfil: { nombre: string; telefono: string | null } } {
  const nombre = entrada.nombre.trim().replace(/\s+/g, " ");
  if (!nombre) return { error: "Ingresá tu nombre." };
  if (nombre.length > 80) return { error: "El nombre puede tener hasta 80 caracteres." };

  const crudo = entrada.telefono.trim();
  if (!crudo) return { perfil: { nombre, telefono: null } };

  const sinSeparadores = crudo.replace(/[\s-]/g, "").replace(/^\+?506(?=\d{8}$)/, "");
  if (!/^\d{8}$/.test(sinSeparadores)) return { error: "El teléfono debe tener 8 dígitos (ej. 8888 1234)." };

  return { perfil: { nombre, telefono: sinSeparadores } };
}
