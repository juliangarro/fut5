import { Skeleton } from "@/components/ui/skeleton";
import { ListaCarga, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoAvisos() {
  return (
    <PantallaCarga className="flex flex-col gap-5 px-5 pt-[52px] pb-6">
      <TituloCarga titulo="Avisos" className="lg:text-2xl" />
      <Skeleton className="h-[96px] w-full rounded-card" />
      <ListaCarga filas={5} />
    </PantallaCarga>
  );
}
