import { Skeleton } from "@/components/ui/skeleton";
import { MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoAgenda() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga titulo="Agenda" />
      <div className="flex gap-2">
        <Skeleton className="h-11 w-32 rounded-full" />
        <Skeleton className="h-11 w-32 rounded-full" />
      </div>
      <div className="flex gap-1.5 overflow-hidden">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-[54px] shrink-0 rounded-slot lg:w-auto lg:flex-1" />
        ))}
      </div>
      <div className="flex flex-col gap-2.5 lg:mr-[344px]">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[68px] w-full rounded-dia" />
        ))}
      </div>
    </PantallaCarga>
  );
}
