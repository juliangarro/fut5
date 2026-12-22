import { Skeleton } from "@/components/ui/skeleton";
import { PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoPagos() {
  return (
    <PantallaCarga className="flex flex-col gap-5 px-5 pt-[52px] pb-8 lg:max-w-2xl lg:px-0 lg:pt-0">
      <TituloCarga titulo="Pagos por revisar" />
      <Skeleton className="h-[480px] w-full rounded-panel sm:h-[300px]" />
    </PantallaCarga>
  );
}
