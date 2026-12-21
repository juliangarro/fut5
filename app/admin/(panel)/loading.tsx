import { Skeleton } from "@/components/ui/skeleton";
import { ListaCarga, NumerosCarga, PantallaCarga } from "@/components/shared/Carga";

// Panel del dueño. Como loading.tsx de /admin, también cubre por un instante
// cualquier pantalla de dueño que se toque antes de que termine su precarga.
export default function CargandoPanel() {
  return (
    <PantallaCarga className="flex flex-col gap-6 px-5 pt-[52px] pb-8 lg:px-0 lg:pt-0">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-10 w-56" />
      </div>
      <Skeleton className="h-[106px] w-full rounded-panel" />
      <NumerosCarga />
      <ListaCarga filas={2} />
    </PantallaCarga>
  );
}
