import { notFound } from "next/navigation";
import { formatearPuntaje } from "@/lib/formato";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { HorasDeCancha } from "../HorasDeCancha";
import { GaleriaFotos } from "@/components/shared/GaleriaFotos";
import { AmenidadesGrid } from "@/components/shared/AmenidadesGrid";
import { parsearAmenidades } from "@/lib/amenidades";
import { hoyCR, sumarDiasCR, yaEmpezoCR } from "@/lib/fecha";
import { primerDiaConLugar } from "@/lib/primerDiaConLugar";
import { vencerReservasAlVuelo } from "@/lib/vencerAlVuelo";
import { ListaResenas } from "@/components/shared/ListaResenas";

export default async function CanchaDetailPage({
  params,
}: {
  params: Promise<{ canchaId: string }>;
}) {
  const { canchaId } = await params;
  const supabase = await createClient();
  await vencerReservasAlVuelo(supabase);

  const hoy = hoyCR();
  const dias = Array.from({ length: 7 }, (_, i) => sumarDiasCR(hoy, i));
  const [{ data: cancha }, { data: slotsDesdeHoy }, { data: resenas }] = await Promise.all([
    supabase
      .from("canchas")
      .select("id, nombre, descripcion, politica_cancelacion, rating_promedio, amenidades, fotos, provincia, canton")
      .eq("id", canchaId)
      .single(),
    supabase
      .from("slots")
      .select("id, fecha, hora_inicio, hora_fin, precio")
      .eq("cancha_id", canchaId)
      .eq("estado", "disponible")
      .gte("fecha", hoy)
      .lte("fecha", dias[6])
      .order("fecha")
      .order("hora_inicio"),
    supabase.rpc("resenas_de_cancha", { p_cancha_id: canchaId, p_limite: 10 }),
  ]);

  if (!cancha) notFound();

  const fotoUrls = (cancha.fotos ?? []).map(
    (path) => supabase.storage.from("fotos-cancha").getPublicUrl(path).data.publicUrl
  );
  const amenidades = parsearAmenidades(cancha.amenidades);

  // Los horarios de hoy que ya empezaron no se ofrecen (la base igual los rechaza).
  const horas = (slotsDesdeHoy ?? []).filter((s) => !yaEmpezoCR(s.fecha, s.hora_inicio));

  return (
    <div className="flex flex-col">
      <GaleriaFotos urls={fotoUrls} alt={cancha.nombre} />

      <div className="relative -mt-[26px] flex flex-col gap-3.5 rounded-t-header bg-background px-5 pt-5 pb-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-[25px] font-bold wrap-anywhere">{cancha.nombre}</h1>
          <div className="flex items-center gap-1.5 text-[15px]">
            {cancha.rating_promedio > 0 ? (
              <>
                <Star className="size-4 shrink-0 fill-brand stroke-brand" />
                <span className="font-bold">{formatearPuntaje(cancha.rating_promedio)}</span>
              </>
            ) : (
              <span className="font-bold">Nueva</span>
            )}
            {cancha.descripcion && <span className="text-neutral-800">· {cancha.descripcion}</span>}
          </div>
          {(cancha.canton || cancha.provincia) && (
            <p className="text-[15px] text-muted-foreground">{[cancha.canton, cancha.provincia].filter(Boolean).join(", ")}</p>
          )}
        </div>

        <HorasDeCancha
          cancha={{ nombre: cancha.nombre, fotoUrl: fotoUrls[0] ?? null }}
          horas={horas}
          dias={dias}
          diaInicial={primerDiaConLugar(dias, horas)}
          hoyISO={hoy}
        />

        {amenidades.length > 0 && (
          <div className="mt-2 flex flex-col gap-3">
            <h2 className="text-lg font-bold">La cancha tiene</h2>
            <AmenidadesGrid amenidades={amenidades} />
          </div>
        )}

        <div className="mt-2 flex flex-col gap-3">
          <h2 className="text-lg font-bold">Reseñas</h2>
          <ListaResenas resenas={resenas ?? []} vacio="Todavía nadie dejó una reseña." />
        </div>

        {cancha.politica_cancelacion && (
          <details className="mt-2">
            <summary className="flex min-h-11 cursor-pointer items-center text-[16px] font-semibold text-terracota-700">
              Ver política de cancelación
            </summary>
            <div className="mt-1 rounded-slot bg-neutral-100 px-4 py-3 text-[15px] whitespace-pre-line text-neutral-800">
              {cancha.politica_cancelacion}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
