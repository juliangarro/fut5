import { Skeleton } from "@/components/ui/skeleton";
import { PantallaCarga } from "@/components/shared/Carga";

// Inicio del dueño. Como loading.tsx de /admin, también cubre por un instante
// cualquier pantalla de dueño que se toque antes de que termine su precarga.
export default function CargandoInicio() {
  return (
    <PantallaCarga className="flex flex-col gap-5 px-5 pt-[52px] pb-8 lg:max-w-2xl lg:px-0 lg:pt-0">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-10 w-56" />
      </div>
      <Skeleton className="h-[60px] w-full rounded-panel" />
      <Skeleton className="h-[220px] w-full rounded-panel" />
    </PantallaCarga>
  );
}
