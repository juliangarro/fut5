import { Skeleton } from "@/components/ui/skeleton";
import { PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoInfoCancha() {
  return (
    <PantallaCarga className="flex max-w-lg flex-col gap-5 px-5 pt-[52px] pb-8 lg:px-0 lg:pt-0">
      <div className="flex flex-col gap-3">
        <TituloCarga titulo="Información de la cancha" volver={{ href: "/admin/canchas", etiqueta: "Volver", atras: true }} className="text-[28px] lg:text-[28px]" />
        <Skeleton className="h-11 w-full rounded-full" />
      </div>
      <Skeleton className="h-[420px] w-full rounded-card" />
    </PantallaCarga>
  );
}
