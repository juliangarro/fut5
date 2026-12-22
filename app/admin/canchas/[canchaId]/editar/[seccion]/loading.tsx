import { Skeleton } from "@/components/ui/skeleton";
import { MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";
import { cn } from "@/lib/utils";

export default function CargandoEditarCancha() {
  return (
    <PantallaCarga className={cn(MARCO, "max-w-lg")}>
      <TituloCarga volver={{ href: "/admin/canchas", etiqueta: "Volver" }} />
      <Skeleton className="h-[52px] w-full rounded-full" />
      <Skeleton className="h-[54px] w-full rounded-full" />
    </PantallaCarga>
  );
}
