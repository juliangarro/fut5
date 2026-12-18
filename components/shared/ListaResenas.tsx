import { RatingStars } from "@/components/shared/RatingStars";
import { formatearFechaLarga } from "@/lib/formato";

export type ResenaVista = { id: string; puntaje: number; comentario: string | null; created_at: string; autor: string; cancha?: string };

export function ListaResenas({ resenas, vacio }: { resenas: ResenaVista[]; vacio: string }) {
  if (resenas.length === 0) return <p className="text-[15px] text-neutral-700">{vacio}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {resenas.map((r) => (
        <li key={r.id} className="rounded-fila border border-border px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[15px] font-bold">
              {r.autor}
              {r.cancha && <span className="font-normal text-neutral-700"> · {r.cancha}</span>}
            </span>
            <RatingStars puntaje={r.puntaje} />
          </div>
          {r.comentario && <p className="mt-1 text-[15px] text-neutral-800">{r.comentario}</p>}
          <p className="mt-1 text-[13px] text-neutral-600">{formatearFechaLarga(r.created_at)}</p>
        </li>
      ))}
    </ul>
  );
}
