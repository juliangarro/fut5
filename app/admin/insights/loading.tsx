import { Skeleton } from "@/components/ui/skeleton";
import { NumerosCarga, PantallaCarga } from "@/components/shared/Carga";

export default function CargandoEstadisticas() {
  return (
    <PantallaCarga className="flex flex-col gap-6 px-[22px] pt-[52px] pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[32px] font-bold">Estadísticas</h1>
        <Skeleton className="h-[50px] w-64 rounded-full" />
      </div>
      <NumerosCarga />
      <Skeleton className="h-[260px] w-full rounded-panel" />
      <Skeleton className="h-[220px] w-full rounded-panel" />
    </PantallaCarga>
  );
}
