import { Skeleton } from "@/components/ui/skeleton";
import { ChipsCarga, NumerosCarga, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoNegocio() {
  return (
    <PantallaCarga className="flex flex-col gap-5 px-5 pt-[52px] pb-8 lg:px-0 lg:pt-0">
      <TituloCarga titulo="Cómo va el negocio" volver={{ href: "/admin/mas", etiqueta: "Volver a Más" }} />
      <ChipsCarga cantidad={3} />
      <NumerosCarga />
      <Skeleton className="h-[240px] w-full rounded-panel" />
    </PantallaCarga>
  );
}
