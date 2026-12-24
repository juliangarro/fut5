import { NextResponse, type NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { normalizarTelefonoCR } from "@/lib/telefono";

// Crea el aporte del amigo (todavía sin comprobante). Pública, sin auth —
// ver route.ts del padre para el porqué del service role acá.
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = createServiceRoleClient();

  const body = await request.json().catch(() => null);
  const nombre = typeof body?.nombre === "string" ? body.nombre.trim() : "";
  const telefonoCrudo = typeof body?.telefono === "string" ? body.telefono.trim() : "";
  const telefono = telefonoCrudo ? normalizarTelefonoCR(telefonoCrudo) : null;
  if (telefonoCrudo && !telefono) {
    return NextResponse.json({ error: "El teléfono debe tener 8 dígitos (o dejalo vacío)." }, { status: 400 });
  }

  if (!nombre || nombre.length > 60) {
    return NextResponse.json({ error: "Escribí tu nombre (máximo 60 caracteres)." }, { status: 400 });
  }

  // La base decide el monto y si todavía hace falta plata, con la reserva
  // bloqueada (migración 31).
  const { data, error } = await supabase.rpc("crear_aporte", { p_token: token, p_nombre: nombre, p_telefono: telefono });
  const aporte = data?.[0];
  if (error || !aporte) {
    if (error?.code === "DC404" || error?.code === "22P02") return NextResponse.json({ error: "Link no encontrado" }, { status: 404 });
    if (error?.code === "DC409") return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("[aportes] no se pudo crear:", error?.code, error?.message);
    return NextResponse.json({ error: "No se pudo registrar tu pago. Intentá de nuevo." }, { status: 500 });
  }

  return NextResponse.json({ aporteId: aporte.aporte_id, monto: aporte.monto });
}
