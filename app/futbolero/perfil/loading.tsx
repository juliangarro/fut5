import { Skeleton } from "@/components/ui/skeleton";
import { ListaCarga, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

export default function CargandoPerfil() {
  return (
    <PantallaCarga className="flex flex-col gap-6 px-5 pt-[52px] pb-6">
      <TituloCarga titulo="Perfil" className="lg:text-2xl" />
      <div className="flex flex-col items-center gap-3 py-2">
        <Skeleton className="size-24 rounded-full" />
        <Skeleton className="h-4 w-48" />
      </div>
      <ListaCarga filas={2} />
      <Skeleton className="h-[320px] w-full rounded-card" />
    </PantallaCarga>
  );
}
