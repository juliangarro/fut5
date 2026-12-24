import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { Aviso } from "@/components/shared/Aviso";
import { NegocioForm } from "./NegocioForm";
import { usuarioActual } from "@/lib/supabase/usuario";
import { BotonVolver } from "@/components/shared/BotonVolver";

export const metadata = { title: "Mi negocio" };

export default async function PerfilNegocioPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const { data: negocio } = await supabase
    .from("perfiles_negocio")
    .select("nombre_negocio, telefono_contacto, email_contacto, cedula, verificado")
    .eq("admin_id", user.id)
    .maybeSingle();

  return (
    <div className="flex max-w-lg flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
      <div className="flex items-center gap-3">
        <BotonVolver href="/admin/mas" aria-label="Volver a Más" />
        <h1 className="text-2xl font-bold lg:text-[32px]">Mi negocio</h1>
      </div>
      {negocio && !negocio.verificado && (
        <Aviso tono="info">
          Dale Cancha todavía no verificó tu negocio. Mientras tanto, tus canchas se
          publican y reciben reservas con normalidad.
        </Aviso>
      )}
      <Card className="px-5 py-5">
        <NegocioForm inicial={negocio} />
      </Card>
    </div>
  );
}
