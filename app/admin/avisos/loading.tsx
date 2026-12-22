import { Skeleton } from "@/components/ui/skeleton";
import { ListaCarga, MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoAvisos() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga titulo="Avisos" volver={{ href: "/admin/mas", etiqueta: "Volver a Más" }} />
      <Skeleton className="h-[96px] w-full rounded-card" />
      <ListaCarga filas={5} />
    </PantallaCarga>
  );
}
