import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { leerAvisos } from "@/lib/avisos";
import { avisosDelDueno } from "@/lib/admin/avisosDueno";
import { reservasPorRevisar } from "@/lib/admin/contarPendientes";
import { BandejaAvisos } from "@/components/shared/BandejaAvisos";
import { ActivarAvisos } from "@/components/shared/ActivarAvisos";
import { usuarioActual } from "@/lib/supabase/usuario";
import { BotonVolver } from "@/components/shared/BotonVolver";

export const metadata = { title: "Avisos" };

export default async function AvisosPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");
  const [avisos, porRevisar] = await Promise.all([leerAvisos(supabase, user.id), reservasPorRevisar(supabase, user.id)]);

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
      <div className="flex items-center gap-3">
        <BotonVolver href="/admin/mas" aria-label="Volver a Más" />
        <h1 className="text-2xl font-bold lg:text-[32px]">Avisos</h1>
      </div>
      <ActivarAvisos />
      <BandejaAvisos avisos={avisosDelDueno(avisos, porRevisar)} />
    </div>
  );
}
