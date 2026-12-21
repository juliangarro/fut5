import { createClient } from "@/lib/supabase/server";
import { ListaCanchas } from "../ListaCanchas";
import { parsearAmenidades } from "@/lib/amenidades";
import { hoyCR, sumarDiasCR, yaEmpezoCR } from "@/lib/fecha";
import { Aviso } from "@/components/shared/Aviso";
import { vencerReservasAlVuelo } from "@/lib/vencerAlVuelo";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function CanchasPage() {
  const supabase = await createClient();
  await vencerReservasAlVuelo(supabase);

  const user = await usuarioActual();

  let nombre = "";
  if (user) {
    const { data: perfil } = await supabase.from("usuarios").select("nombre").eq("id", user.id).single();
    nombre = perfil?.nombre ?? "";
  }

  const { data: canchas, error } = await supabase
    .from("canchas")
    .select("id, nombre, descripcion, rating_promedio, fotos, amenidades, provincia, canton")
    .order("rating_promedio", { ascending: false });

  if (error) {
    return (
      <div className="px-[22px] pt-[52px]">
        <Aviso tono="error">No se pudieron cargar las canchas: {error.message}</Aviso>
      </div>
    );
  }

  // D4: mínimo de slots.precio disponible en los próximos 14 días, por cancha.
  const hoy = hoyCR();
  const en14 = sumarDiasCR(hoy, 14);
  const { data: slotsDisponibles } = await supabase
    .from("slots")
    .select("cancha_id, precio, fecha, hora_inicio")
    .eq("estado", "disponible")
    .gte("fecha", hoy)
    .lte("fecha", en14);

  const precioMinimoPorCancha = new Map<string, number>();
  const disponiblesPorCancha = new Map<string, { fecha: string; hora_inicio: string }[]>();
  for (const slot of slotsDisponibles ?? []) {
    if (yaEmpezoCR(slot.fecha, slot.hora_inicio)) continue;
    const lista = disponiblesPorCancha.get(slot.cancha_id) ?? [];
    lista.push({ fecha: slot.fecha, hora_inicio: slot.hora_inicio });
    disponiblesPorCancha.set(slot.cancha_id, lista);
    const actual = precioMinimoPorCancha.get(slot.cancha_id);
    if (actual === undefined || slot.precio < actual) {
      precioMinimoPorCancha.set(slot.cancha_id, slot.precio);
    }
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
    precioDesde: precioMinimoPorCancha.get(c.id) ?? null,
    provincia: c.provincia,
    canton: c.canton,
    disponibles: disponiblesPorCancha.get(c.id) ?? [],
  }));

  const dias = Array.from({ length: 7 }, (_, i) => sumarDiasCR(hoy, i));

  return (
    <div className="flex flex-col gap-4 pb-6">
      <ListaCanchas canchas={canchasConDatos} nombre={nombre} dias={dias} hoyISO={hoy} />
    </div>
  );
}
