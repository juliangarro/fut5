import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import Link from "@/components/shared/Enlace";
import { createClient } from "@/lib/supabase/server";
import { usuarioActual } from "@/lib/supabase/usuario";
import { AMENIDADES_DISPONIBLES, parsearAmenidades } from "@/lib/amenidades";
import { formatearTelefono } from "@/lib/telefono";
import { contar } from "@/lib/plural";
import { ReglasHorario } from "@/components/admin/ReglasHorario";
import { claseChip } from "@/components/admin/chips";
import { Aviso } from "@/components/shared/Aviso";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { MARCO } from "@/components/shared/Carga";

// Todo lo de una cancha en una pantalla: el horario de la semana y sus datos
// en renglones; se edita solo lo que se toca (odd/tasks/pantallas-dueno.md S3).
export default async function FichaCanchaPage({
  params,
  searchParams,
}: {
  params: Promise<{ canchaId: string }>;
  searchParams: Promise<{ guardado?: string }>;
}) {
  const [{ canchaId }, { guardado }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) return null;

  const [{ data: canchas }, { data: reglas }] = await Promise.all([
    supabase
      .from("canchas")
      .select("id, nombre, numero_sinpe, descripcion, politica_cancelacion, amenidades, fotos, provincia, canton")
      .eq("admin_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("reglas_horario")
      .select("id, dias_semana, hora_inicio, hora_fin, duracion_bloque_minutos, precio")
      .eq("cancha_id", canchaId)
      .eq("activa", true)
      .order("created_at"),
  ]);
  const cancha = canchas?.find((c) => c.id === canchaId);
  if (!canchas || !cancha) notFound();

  const servicios = parsearAmenidades(cancha.amenidades).map((k) => AMENIDADES_DISPONIBLES.find((a) => a.key === k)!.label);
  const fotos = cancha.fotos?.length ?? 0;
  const renglones = [
    { seccion: "fotos", titulo: "Fotos", valor: fotos ? contar(fotos, "foto") : "Todavía no hay" },
    { seccion: "sinpe", titulo: "Número SINPE", valor: formatearTelefono(cancha.numero_sinpe) },
    {
      seccion: "nombre",
      titulo: "Nombre y ubicación",
      valor: [cancha.canton, cancha.provincia].filter(Boolean).join(", ") || "Falta la ubicación",
    },
    {
      seccion: "descripcion",
      titulo: "Descripción y servicios",
      valor: cancha.descripcion || servicios.join(", ") || "Todavía no hay",
    },
  ];

  return (
    <div className={MARCO}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <BotonVolver href="/admin/canchas" aria-label="Volver a canchas" />
          <h1 className="min-w-0 text-2xl font-bold break-words lg:text-[32px]">{cancha.nombre}</h1>
        </div>
        {canchas.length > 1 && (
          <nav aria-label="Cancha" className="hidden flex-wrap gap-2 lg:flex">
            {canchas.map((c) => (
              <Link key={c.id} href={`/admin/canchas/${c.id}`} replace aria-current={c.id === canchaId ? "page" : undefined} className={claseChip(c.id === canchaId)}>
                {c.nombre}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {guardado === "1" && <Aviso tono="exito">Cambios guardados.</Aviso>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <ReglasHorario canchaId={canchaId} reglas={reglas ?? []} />
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-panel bg-card">
          {renglones.map((r) => (
            <li key={r.seccion}>
              <Link href={`/admin/canchas/${canchaId}/editar/${r.seccion}`} className="flex min-h-[68px] items-center gap-3 px-5 py-2.5 hover:bg-accent">
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold">{r.titulo}</span>
                  <span className="block truncate text-[16px] text-neutral-800">{r.valor}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
