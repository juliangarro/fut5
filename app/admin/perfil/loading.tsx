import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoNegocio() {
  return (
    <PantallaCarga className={cn(MARCO, "max-w-lg")}>
      <TituloCarga titulo="Mi negocio" volver={{ href: "/admin/mas", etiqueta: "Volver a Más" }} />
      <Skeleton className="h-[380px] w-full rounded-card" />
    </PantallaCarga>
  );
}
