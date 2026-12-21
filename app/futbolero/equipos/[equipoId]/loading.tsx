import { BotonVolver } from "@/components/shared/BotonVolver";
import { Skeleton } from "@/components/ui/skeleton";
import { FichaCarga, PantallaCarga, SeccionCarga } from "@/components/shared/Carga";

export default function CargandoEquipo() {
  return (
    <PantallaCarga className="flex flex-col gap-5 px-5 pt-[52px] pb-6">
      <BotonVolver href="/futbolero/equipos" aria-label="Volver a mis equipos" />
      <FichaCarga />
      <Skeleton className="h-[120px] w-full rounded-card" />
      <SeccionCarga titulo="Próximos partidos" filas={2} />
    </PantallaCarga>
  );
}
