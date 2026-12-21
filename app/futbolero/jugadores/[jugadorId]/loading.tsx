import { Skeleton } from "@/components/ui/skeleton";
import { FichaCarga, PantallaCarga, SeccionCarga } from "@/components/shared/Carga";

export default function CargandoJugador() {
  return (
    <PantallaCarga className="flex flex-col gap-6 px-5 pt-[52px] pb-6">
      <Skeleton className="size-11 rounded-full" />
      <FichaCarga />
      <SeccionCarga filas={3} />
    </PantallaCarga>
  );
}
