export type DatosReservaManual = {
  slotId: string;
  clienteNombre: string;
  clienteTelefono: string | null;
  monto: number;
};

export function validarReservaManual(formData: FormData): { datos: DatosReservaManual } | { error: string } {
  const slotId = String(formData.get("slot_id") ?? "");
  const clienteNombre = String(formData.get("cliente_nombre") ?? "").trim();
  const telefono = String(formData.get("cliente_telefono") ?? "").replace(/[\s-]/g, "");
  const monto = Number(formData.get("monto"));

  if (!slotId) return { error: "Elegí la hora." };
  if (clienteNombre.length < 2 || clienteNombre.length > 80) return { error: "Escribí el nombre." };
  if (telefono && !/^(\+506)?\d{8}$/.test(telefono)) return { error: "El teléfono debe tener 8 dígitos (con o sin +506)." };
  if (!Number.isFinite(monto) || monto < 0) return { error: "Escribí el precio." };

  return { datos: { slotId, clienteNombre, clienteTelefono: telefono || null, monto } };
}

/** Días hacia adelante que muestra la agenda del dueño ("Próximos 14 días"). */
export const DIAS_AGENDA = 14;
