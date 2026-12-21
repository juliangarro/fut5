export type DatosNegocio = {
  nombre_negocio: string;
  telefono_contacto: string | null;
  email_contacto: string | null;
  cedula: string | null;
};

export function validarNegocio(formData: FormData): { datos: DatosNegocio } | { error: string } {
  const nombre = String(formData.get("nombre_negocio") ?? "").trim();
  const telefono = String(formData.get("telefono_contacto") ?? "").replace(/[\s-]/g, "");
  const email = String(formData.get("email_contacto") ?? "").trim().toLowerCase();
  const cedula = String(formData.get("cedula") ?? "").replace(/[\s-]/g, "");

  if (nombre.length < 2 || nombre.length > 100) return { error: "El nombre del negocio debe tener entre 2 y 100 caracteres." };
  if (telefono && !/^(\+506)?\d{8}$/.test(telefono)) return { error: "El teléfono debe tener 8 dígitos (con o sin +506)." };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Correo de contacto inválido." };
  if (cedula && (cedula.length < 9 || cedula.length > 20)) return { error: "La cédula debe tener entre 9 y 20 caracteres." };

  return { datos: { nombre_negocio: nombre, telefono_contacto: telefono || null, email_contacto: email || null, cedula: cedula || null } };
}
