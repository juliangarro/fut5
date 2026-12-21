import { sumarDiasCR } from "@/lib/fecha";
import { formatearFechaLarga } from "@/lib/formato";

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

  if (!slotId) return { error: "Elegí el horario." };
  if (clienteNombre.length < 2 || clienteNombre.length > 80) return { error: "Escribí el nombre del cliente." };
  if (telefono && !/^(\+506)?\d{8}$/.test(telefono)) return { error: "El teléfono debe tener 8 dígitos (con o sin +506)." };
  if (!Number.isFinite(monto) || monto < 0) return { error: "Monto inválido." };

  return { datos: { slotId, clienteNombre, clienteTelefono: telefono || null, monto } };
}

/** Días hacia adelante que muestra la agenda del dueño ("Próximos 14 días"). */
export const DIAS_AGENDA = 14;

/**
 * Aviso después de agregar una reserva manual. Si la fecha queda fuera de la
 * agenda visible, el dueño veía "Reserva agregada" sobre una lista vacía.
 */
export function avisoReservaCreada(fecha: string, hoy: string): string {
  const base = "Reserva agregada. El horario ya no está disponible en la app.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return base;
  if (fecha <= sumarDiasCR(hoy, DIAS_AGENDA)) return base;
  return `Reserva agregada para el ${formatearFechaLarga(fecha)}. Queda después de los próximos ${DIAS_AGENDA} días, por eso no aparece en esta lista.`;
}
