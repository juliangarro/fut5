import Link from "@/components/shared/Enlace";
import { Star } from "lucide-react";
import { FotoCancha } from "@/components/shared/FotoCancha";
import { formatearColones, formatearPuntaje } from "@/lib/formato";

export function CanchaCard({
  id,
  nombre,
  descripcion,
  ratingPromedio,
  fotoUrl,
  precioDesde,
}: {
  id: string;
  nombre: string;
  descripcion?: string | null;
  ratingPromedio: number;
  fotoUrl?: string | null;
  precioDesde?: number | null;
}) {
  return (
    <Link
      href={`/futbolero/canchas/${id}`}
      className="flex flex-col overflow-hidden rounded-card bg-card shadow-sm motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-[0.98] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <FotoCancha url={fotoUrl} alt={nombre} className="h-24 w-full rounded-none" />
      <div className="flex flex-col gap-0.5 pt-3 px-3.5 pb-3.5">
        <h3 className="text-[15px] font-bold text-foreground">{nombre}</h3>
        <div className="flex items-start gap-1 text-[13px] text-neutral-800">
          {ratingPromedio > 0 ? (
            <>
              <Star className="mt-[3px] size-3 shrink-0 fill-brand stroke-brand" />
              <span>{formatearPuntaje(ratingPromedio)}</span>
            </>
          ) : (
            <span>Nueva</span>
          )}
          {/* Hasta dos líneas: en una sola, el cantón y la descripción se cortaban en el teléfono. */}
          {descripcion && <span className="line-clamp-2">· {descripcion}</span>}
        </div>
        {precioDesde != null && (
          <span className="text-[15px] font-bold text-foreground">
            desde {formatearColones(precioDesde)}
          </span>
        )}
      </div>
    </Link>
  );
}
