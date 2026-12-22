import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { usuarioActual } from "@/lib/supabase/usuario";
import { parsearAmenidades } from "@/lib/amenidades";
import { esSeccionCancha, SECCIONES_CANCHA } from "@/lib/admin/seccionesCancha";
import { FotosCanchaUploader } from "@/components/admin/FotosCanchaUploader";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { MARCO } from "@/components/shared/Carga";
import { cn } from "@/lib/utils";
import { FormSeccion } from "../FormSeccion";

export default async function EditarCanchaPage({ params }: { params: Promise<{ canchaId: string; seccion: string }> }) {
  const { canchaId, seccion } = await params;
  if (!esSeccionCancha(seccion)) notFound();
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) return null;

  const { data: cancha } = await supabase
    .from("canchas")
    .select("admin_id, nombre, numero_sinpe, descripcion, politica_cancelacion, amenidades, fotos, provincia, canton")
    .eq("id", canchaId)
    .single();
  if (!cancha || cancha.admin_id !== user.id) notFound();

  return (
    <div className={cn(MARCO, "max-w-lg")}>
      <div className="flex items-center gap-3">
        <BotonVolver href={`/admin/canchas/${canchaId}`} aria-label={`Volver a ${cancha.nombre}`} />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{SECCIONES_CANCHA[seccion]}</h1>
          <p className="truncate text-[15px] text-muted-foreground">{cancha.nombre}</p>
        </div>
      </div>
      {seccion === "fotos" ? (
        <FotosCanchaUploader canchaId={canchaId} fotosIniciales={cancha.fotos ?? []} />
      ) : (
        <FormSeccion canchaId={canchaId} seccion={seccion} cancha={{ ...cancha, amenidades: parsearAmenidades(cancha.amenidades) }} />
      )}
    </div>
  );
}
