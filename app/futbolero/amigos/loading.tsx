import { Skeleton } from "@/components/ui/skeleton";
import { PantallaCarga, SeccionCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoAmigos() {
  return (
    <PantallaCarga className="flex flex-col gap-5 px-5 pt-[52px] pb-6">
      <TituloCarga titulo="Amigos" volver={{ href: "/futbolero/perfil", etiqueta: "Volver al perfil" }} className="lg:text-2xl" />
      <Skeleton className="h-[50px] w-full rounded-full" />
      <SeccionCarga filas={4} conAvatar />
    </PantallaCarga>
  );
}
