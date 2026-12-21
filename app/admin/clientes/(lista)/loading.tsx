import { cn } from "@/lib/utils";
import { MARCO, PantallaCarga, SeccionCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoClientes() {
  return (
    <PantallaCarga className={cn(MARCO, "gap-6")}>
      <TituloCarga titulo="Clientes" />
      <SeccionCarga titulo="Quiénes reservan más" filas={6} />
    </PantallaCarga>
  );
}
