import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoReservaManual() {
  return (
    <PantallaCarga className={cn(MARCO, "max-w-lg")}>
      <TituloCarga titulo="Agregar reserva" volver={{ href: "/admin/reservas", etiqueta: "Volver a reservas" }} className="lg:text-2xl" />
      <p className="text-[15px] text-neutral-800">
        Para reservas que te llegan por teléfono o WhatsApp. El horario queda ocupado en la app para que nadie más lo
        reserve.
      </p>
      <Skeleton className="h-[360px] w-full rounded-card" />
    </PantallaCarga>
  );
}
