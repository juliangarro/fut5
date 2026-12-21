import Link from "@/components/shared/Enlace";
import { ChevronLeft } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { PantallaCarga } from "@/components/shared/Carga";

// Misma cabecera que ReservaEstado, con el enlace real para volver mientras carga.
export default function CargandoReserva() {
  return (
    <PantallaCarga className="flex flex-col gap-3.5 pb-10">
      <div className="flex flex-col gap-4 rounded-b-header bg-card px-[22px] pt-[52px] pb-5 md:mx-[22px] md:mt-6 md:rounded-header md:pt-5">
        <Link
          href="/futbolero/reservas"
          className="flex h-11 w-fit items-center gap-1 rounded-full pl-1 pr-3 text-[15px] font-semibold"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
          Mis reservas
        </Link>
        <div className="flex items-center gap-4">
          <Skeleton className="size-[52px] shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-3.5 px-[22px]">
        <Skeleton className="h-[140px] w-full rounded-card" />
        <Skeleton className="h-[180px] w-full rounded-card" />
      </div>
    </PantallaCarga>
  );
}
