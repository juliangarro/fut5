import { Skeleton } from "@/components/ui/skeleton";
import { NumerosCarga, PantallaCarga } from "@/components/shared/Carga";

export default function CargandoEstadisticas() {
  return (
    <PantallaCarga className="flex flex-col gap-6 px-5 pt-[52px] pb-8 lg:px-0 lg:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold lg:text-[32px]">Estadísticas</h1>
        <Skeleton className="h-[50px] w-64 rounded-full" />
      </div>
      <NumerosCarga />
      <Skeleton className="h-[260px] w-full rounded-panel" />
      <Skeleton className="h-[220px] w-full rounded-panel" />
    </PantallaCarga>
  );
}
