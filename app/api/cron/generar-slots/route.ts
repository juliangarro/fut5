import { NextResponse, type NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { generarSlotsParaReglas } from "@/lib/admin/generarSlots";

// Invocado por Vercel Cron (ver vercel.json) una vez por día para extender
// el horizonte de Slots de todas las reglas de horario activas (roadmap
// Fase 1 #1). Service role porque es una operación de sistema sobre las
// canchas de todos los AdminCancha.
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  // Fallar cerrado si la env var no está seteada (mismo criterio que los otros crons).
  if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const { data: reglas, error: errorReglas } = await supabase
    .from("reglas_horario")
    .select("id, cancha_id, dias_semana, hora_inicio, hora_fin, duracion_bloque_minutos, precio")
    .eq("activa", true);

  if (errorReglas) {
    return NextResponse.json({ error: errorReglas.message }, { status: 500 });
  }

  const { error, intentados } = await generarSlotsParaReglas(supabase, reglas ?? []);
  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json({ ok: true, reglas: (reglas ?? []).length, slotsIntentados: intentados });
}
