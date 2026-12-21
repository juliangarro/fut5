import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hoyCR, sumarDiasCR, yaEmpezoCR } from "@/lib/fecha";
import { Card } from "@/components/ui/card";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { FormReservaManual } from "./FormReservaManual";
import { usuarioActual } from "@/lib/supabase/usuario";

// Dueño #N1: reservas que llegan por teléfono o WhatsApp (odd/tasks/fase-1-2.md S9).
export default async function NuevaReservaManualPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const hoy = hoyCR();
  const { data: canchas } = await supabase.from("canchas").select("id, nombre").eq("admin_id", user.id).order("nombre");
  const ids = (canchas ?? []).map((c) => c.id);
  const { data: slotsDesdeHoy } = ids.length
    ? await supabase
        .from("slots")
        .select("id, cancha_id, fecha, hora_inicio, hora_fin, precio")
        .in("cancha_id", ids)
        .eq("estado", "disponible")
        .gte("fecha", hoy)
        .lte("fecha", sumarDiasCR(hoy, 30))
        .order("fecha")
        .order("hora_inicio")
    : { data: [] };
  const slots = (slotsDesdeHoy ?? []).filter((s) => !yaEmpezoCR(s.fecha, s.hora_inicio));

  return (
    <div className="flex max-w-lg flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
      <div className="flex items-center gap-3">
        <BotonVolver href="/admin/reservas" aria-label="Volver a reservas" />
        <h1 className="text-2xl font-bold">Agregar reserva</h1>
      </div>
      <p className="text-[15px] text-neutral-800">
        Para reservas que te llegan por teléfono o WhatsApp. El horario queda ocupado en la app para que nadie más lo
        reserve.
      </p>
      <Card className="px-5 py-5">
        <FormReservaManual canchas={canchas ?? []} slots={slots ?? []} hoyISO={hoy} />
      </Card>
    </div>
  );
}
