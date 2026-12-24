import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { usuarioActual } from "@/lib/supabase/usuario";

// Direcciones del flujo anterior (/reservar/<hora> y /reservar/<hora>/comprobante)
// que alguien pudo dejar abiertas o guardadas. Ahora se paga en la reserva.
export default async function ReservarAnterior({ params }: { params: Promise<{ canchaId: string; slotId: string }> }) {
  const { canchaId, slotId } = await params;
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: reserva } = await supabase
    .from("reservas")
    .select("id")
    .eq("slot_id", slotId)
    .eq("futbolero_id", user.id)
    .in("estado", ["creada", "pendiente_validacion"])
    .maybeSingle();
  redirect(reserva ? `/futbolero/reservas/${reserva.id}` : `/futbolero/canchas/${canchaId}`);
}
