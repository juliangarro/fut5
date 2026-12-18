import { NextResponse, type NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

// Vercel Cron diario (vercel.json): mantiene publicadas las próximas 4
// semanas de cada horario semanal (odd/tasks/fase-1-2.md S10). Una vez por
// día alcanza, porque el horizonte es de semanas.
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("generar_slots_desde_reglas", {});
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, creados: data });
}
