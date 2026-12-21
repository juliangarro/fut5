import { Skeleton } from "@/components/ui/skeleton";
import { FotoCarga, PantallaCarga } from "@/components/shared/Carga";

// Fondo de FondoDetalleCancha sin datos. Casi nunca se ve: el botón
// "Continuar" precarga esta pantalla completa al elegir el horario.
export default function CargandoPago() {
  return (
    <PantallaCarga>
      <div aria-hidden className="fixed inset-0 -z-10 opacity-50 blur-[1px]">
        <FotoCarga className="h-[240px] w-full" />
        <div className="px-5 pt-4">
          <Skeleton className="h-7 w-2/3" />
        </div>
      </div>
    </PantallaCarga>
  );
}
