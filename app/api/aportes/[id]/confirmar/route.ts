import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { verificarPropiedadAdminAporte } from "../_ownership";
import { despuesDeResponder } from "@/lib/despuesDeResponder";
import { avisarCambioReserva } from "@/lib/avisosReserva";

// `aportes` no tiene policy de UPDATE (ver migración 00000000000007) — la
// verificación de que quien confirma es el admin de la cancha pasa por acá
// (createClient(), con sesión), y la escritura por el service role. El
// trigger aportes_confirmar_reserva se encarga de confirmar la reserva sola
// si esta confirmación completa el monto.
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: aporteId } = await params;
  const supabase = await createClient();

  const { error, status, aporte, reserva: antes } = await verificarPropiedadAdminAporte(supabase, aporteId);
  if (error) return NextResponse.json({ error }, { status });

  if (aporte!.estado !== "comprobante_subido") {
    return NextResponse.json({ error: "Este aporte no tiene un comprobante pendiente de revisión." }, { status: 409 });
  }

  const service = createServiceRoleClient();
  const { data: cambiado, error: errorUpdate } = await service
    .from("aportes")
    .update({ estado: "confirmado", resuelto_at: new Date().toISOString() })
    .eq("id", aporteId)
    .eq("estado", "comprobante_subido")
    .select("id");

  if (errorUpdate) return NextResponse.json({ error: "No se pudo guardar. Intentá de nuevo." }, { status: 500 });
  // Otra pestaña u otro teléfono lo resolvió primero.
  if (!cambiado?.length) return NextResponse.json({ error: "Este pago ya se revisó." }, { status: 409 });

  // Con el último pago la base confirma la reserva sola: avisarle a quien organiza.
  const { data: reserva } =
    antes!.estado === "creada"
      ? await service.from("reservas").select("estado").eq("id", aporte!.reserva_id).single()
      : { data: null };
  if (reserva?.estado === "confirmada") {
    despuesDeResponder(() => avisarCambioReserva(aporte!.reserva_id, "confirmada"));
  }

  return NextResponse.json({ ok: true });
}
