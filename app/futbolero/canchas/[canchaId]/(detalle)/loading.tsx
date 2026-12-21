import { Skeleton } from "@/components/ui/skeleton";
import { PantallaCarga } from "@/components/shared/Carga";

// Antes el detalle de cancha y el paso de reservar heredaban el esqueleto de
// la lista (una grilla de tarjetas) o no mostraban nada por ~3 s tras tocar
// "Continuar". Este tiene la forma del detalle: foto, título y horarios.
export default function CargandoCancha() {
  return (
    <PantallaCarga className="flex flex-col gap-4 pb-6">
      <Skeleton className="h-[170px] w-full rounded-none" />
      <div className="flex flex-col gap-2 px-5">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
      </div>
      <div className="flex gap-2 px-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-14 rounded-dia" />
        ))}
      </div>
      <div className="flex flex-wrap gap-2.5 px-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-[100px] rounded-slot" />
        ))}
      </div>
    </PantallaCarga>
  );
}
