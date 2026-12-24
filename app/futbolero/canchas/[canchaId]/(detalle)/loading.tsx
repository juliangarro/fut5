import { Skeleton } from "@/components/ui/skeleton";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { FotoCarga, PantallaCarga } from "@/components/shared/Carga";

// Misma forma que el detalle (GaleriaFotos + lámina): ilustración de 196 px,
// botón de volver real y la lámina redondeada encima, con título, días y
// horarios. Antes el detalle heredaba el esqueleto de la lista.
export default function CargandoCancha() {
  return (
    <PantallaCarga className="flex flex-col">
      <div className="relative h-[196px] w-full">
        <div className="absolute top-[52px] left-5 z-10">
          <BotonVolver href="/futbolero/canchas" aria-label="Volver a Buscar" sobreFoto />
        </div>
        <FotoCarga className="h-[196px] w-full" />
      </div>
      <div className="relative -mt-[26px] flex flex-col gap-3.5 rounded-t-header bg-background px-5 pt-5 pb-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
        </div>
        <div className="grid grid-cols-7 gap-1 md:max-w-[560px] md:gap-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-[58px] rounded-slot" />
          ))}
        </div>
        <Skeleton className="h-[22px] w-3/4" />
        <div className="grid grid-cols-3 gap-2 md:grid-cols-[repeat(auto-fill,minmax(112px,1fr))]">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 rounded-slot" />
          ))}
        </div>
      </div>
    </PantallaCarga>
  );
}
