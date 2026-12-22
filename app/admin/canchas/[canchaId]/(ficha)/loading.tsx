import { Skeleton } from "@/components/ui/skeleton";
import { MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoFichaCancha() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga volver={{ href: "/admin/canchas", etiqueta: "Volver a canchas" }} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <Skeleton className="h-[260px] w-full rounded-panel" />
        <Skeleton className="h-[275px] w-full rounded-panel" />
      </div>
    </PantallaCarga>
  );
}
