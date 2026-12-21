import { Skeleton } from "@/components/ui/skeleton";
import { PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoHorarios() {
  return (
    <PantallaCarga className="grid max-w-lg grid-cols-1 gap-5 px-5 pt-[52px] pb-8 lg:px-0 lg:pt-0 lg:max-w-5xl lg:grid-cols-2 lg:items-start lg:gap-x-8">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <TituloCarga volver={{ href: "/admin/canchas", etiqueta: "Volver", atras: true }} accion />
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
        <Skeleton className="h-[300px] w-full rounded-panel" />
      </div>
      <Skeleton className="h-[260px] w-full rounded-panel" />
    </PantallaCarga>
  );
}
