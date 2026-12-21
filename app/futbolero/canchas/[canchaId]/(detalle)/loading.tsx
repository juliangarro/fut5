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
        <div className="mt-1 flex flex-col gap-3">
          <h2 className="text-lg font-bold">Horarios disponibles</h2>
          <div className="flex gap-1.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-[62px] w-[52px] rounded-dia" />
            ))}
          </div>
          <div className="flex flex-wrap gap-2.5 pt-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-[100px] rounded-slot" />
            ))}
          </div>
        </div>
      </div>
    </PantallaCarga>
  );
}
