import { Skeleton } from "@/components/ui/skeleton";
import { MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoCanchas() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga titulo="Canchas" accion />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} className="h-[80px] w-full rounded-fila" />
        ))}
      </div>
    </PantallaCarga>
  );
}
