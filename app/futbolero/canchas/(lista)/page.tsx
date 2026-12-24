import { createClient } from "@/lib/supabase/server";
import { ListaCanchas } from "../ListaCanchas";
import { parsearAmenidades } from "@/lib/amenidades";
import { hoyCR, sumarDiasCR, yaEmpezoCR } from "@/lib/fecha";
import { Aviso } from "@/components/shared/Aviso";
import { vencerReservasAlVuelo } from "@/lib/vencerAlVuelo";
import { primerDiaConLugar } from "@/lib/primerDiaConLugar";
import type { HoraLibre } from "@/lib/buscar";

export const metadata = { title: "Buscar" };

export default async function CanchasPage() {
  const supabase = await createClient();
  await vencerReservasAlVuelo(supabase);

  const hoy = hoyCR();
  const dias = Array.from({ length: 7 }, (_, i) => sumarDiasCR(hoy, i));
  const [{ data: canchas, error }, { data: slotsDisponibles }] = await Promise.all([
    supabase
      .from("canchas")
      .select("id, nombre, descripcion, rating_promedio, fotos, amenidades, provincia, canton")
      .order("rating_promedio", { ascending: false }),
    supabase
      .from("slots")
      .select("id, cancha_id, precio, fecha, hora_inicio, hora_fin")
      .eq("estado", "disponible")
      .gte("fecha", hoy)
      .lte("fecha", dias[6])
      .order("fecha")
      .order("hora_inicio"),
  ]);

  if (error) {
    return (
      <div className="px-[22px] pt-[52px]">
        <Aviso tono="error">No se pudieron cargar las canchas: {error.message}</Aviso>
      </div>
    );
  }

  const horasPorCancha = new Map<string, HoraLibre[]>();
  for (const { cancha_id, ...hora } of slotsDisponibles ?? []) {
    if (yaEmpezoCR(hora.fecha, hora.hora_inicio)) continue;
    const lista = horasPorCancha.get(cancha_id) ?? [];
    lista.push(hora);
    horasPorCancha.set(cancha_id, lista);
  }

  const canchasConDatos = canchas.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    descripcion: c.descripcion,
    ratingPromedio: c.rating_promedio,
    fotoUrl: c.fotos?.[0]
      ? supabase.storage.from("fotos-cancha").getPublicUrl(c.fotos[0]).data.publicUrl
      : null,
    amenidades: parsearAmenidades(c.amenidades),
    precioDesde: null,
    provincia: c.provincia,
    canton: c.canton,
    horas: horasPorCancha.get(c.id) ?? [],
  }));

  return (
    <div className="pb-6">
      <ListaCanchas
        canchas={canchasConDatos}
        dias={dias}
        diaInicial={primerDiaConLugar(dias, [...horasPorCancha.values()].flat())}
        hoyISO={hoy}
      />
    </div>
  );
}
