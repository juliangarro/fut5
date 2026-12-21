import { Skeleton } from "@/components/ui/skeleton";
import { MARCO, PantallaCarga, TituloCarga } from "@/components/shared/Carga";

// Con varias canchas, Horarios es un selector de cancha; con una sola,
// redirige a sus horarios y se ve el esqueleto de esa pantalla.
export default function CargandoHorarios() {
  return (
    <PantallaCarga className={MARCO}>
      <TituloCarga titulo="Horarios" />
      <p className="text-[15px] text-muted-foreground">Elegí la cancha para publicar o revisar sus horarios.</p>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} className="h-[54px] w-full rounded-fila" />
        ))}
      </div>
    </PantallaCarga>
  );
}
