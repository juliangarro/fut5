import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

type Cuerpo = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };

function leer(body: Cuerpo) {
  const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
  const p256dh = typeof body.keys?.p256dh === "string" ? body.keys.p256dh : "";
  const auth = typeof body.keys?.auth === "string" ? body.keys.auth : "";
  if (!endpoint.startsWith("https://") || !p256dh || !auth || endpoint.length > 1000) return null;
  return { endpoint, p256dh, auth };
}

/** Guarda la suscripción push de este navegador para el usuario logueado. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const datos = leer(await request.json().catch(() => ({})));
  if (!datos) return NextResponse.json({ error: "Suscripción inválida" }, { status: 400 });

  // Un navegador compartido que ya estaba suscrito por otra cuenta: la
  // suscripción pasa a esta cuenta, para que los avisos de la anterior no
  // le sigan llegando a quien usa el dispositivo ahora. Con la sesión del
  // usuario, RLS no deja borrar la fila ajena, así que va con el service
  // role, una vez verificado quién llama.
  const servicio = createServiceRoleClient();
  await servicio.from("push_suscripciones").delete().eq("endpoint", datos.endpoint);
  const { error } = await servicio.from("push_suscripciones").insert({ user_id: user.id, ...datos });
  if (error) return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Cuerpo;
  if (typeof body.endpoint !== "string") return NextResponse.json({ error: "Falta endpoint" }, { status: 400 });
  await supabase.from("push_suscripciones").delete().eq("endpoint", body.endpoint).eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
