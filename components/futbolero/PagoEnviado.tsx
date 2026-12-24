import { Check, Hourglass } from "lucide-react";
import Link from "@/components/shared/Enlace";
import { FotoCancha } from "@/components/shared/FotoCancha";
import { buttonVariants } from "@/components/ui/button";
import { formatearFechaLarga, formatearRangoHoras, primeraMayuscula } from "@/lib/formato";
import { cn } from "@/lib/utils";

/** Justo después de enviar la captura: qué pasó, qué sigue y que no hay nada más que hacer. */
export function PagoEnviado({
  cancha,
  slot,
}: {
  cancha: { nombre: string; foto: string | null };
  slot: { fecha: string; hora_inicio: string; hora_fin: string };
}) {
  return (
    <div className="flex flex-col gap-4 px-[22px] pt-[72px] pb-8 md:pt-8">
      <span className="flex size-[60px] items-center justify-center rounded-full bg-sage-700">
        <Check className="size-7 text-background" aria-hidden="true" />
      </span>
      <div role="status" className="flex flex-col gap-1.5">
        <h1 className="text-[27px] font-bold leading-tight">Listo, ya enviaste el pago</h1>
        <p className="text-[16px] text-neutral-800">
          La cancha lo revisa y te avisamos acá. Mientras tanto, la hora sigue apartada para vos.
        </p>
      </div>
      <div className="flex items-center gap-3.5 rounded-card bg-card px-4 py-3.5">
        <FotoCancha url={cancha.foto} alt="" className="size-16 shrink-0 rounded-slot" />
        <div className="min-w-0">
          <p className="text-[17px] font-bold wrap-anywhere">{cancha.nombre}</p>
          <p className="text-[15px] text-neutral-800">{primeraMayuscula(formatearFechaLarga(slot.fecha))}</p>
          <p className="text-[15px] text-neutral-800">{formatearRangoHoras(slot.hora_inicio, slot.hora_fin)}</p>
        </div>
      </div>
      <p className="flex items-center gap-2.5 rounded-slot bg-terracota-200 px-4 py-3 text-[15px] text-terracota-900">
        <Hourglass className="size-[18px] shrink-0" aria-hidden="true" />
        <span>
          <strong>En revisión.</strong> No tenés que hacer nada más.
        </span>
      </p>
      <Link href="/futbolero/reservas" className={cn(buttonVariants({ size: "lg" }), "w-full md:w-fit")}>
        Ver mis reservas
      </Link>
    </div>
  );
}
