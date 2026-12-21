import Link from "@/components/shared/Enlace";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hoyCR, sumarDiasCR, yaEmpezoCR } from "@/lib/fecha";
import { CrearSlotForm } from "@/components/CrearSlotForm";
import { ReglasHorario } from "@/components/admin/ReglasHorario";
import { AccionesSlot } from "@/components/admin/AccionesSlot";
import { SelectorCancha } from "@/components/admin/SelectorCancha";
import { BotonVolverAtras } from "@/components/shared/BotonVolverAtras";
import { Aviso } from "@/components/shared/Aviso";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatearColones, formatearDiaCorto, formatearRangoHoras, etiquetaEstadoSlot, primeraMayuscula } from "@/lib/formato";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function NuevoSlotPage({
  params,
  searchParams,
}: {
  params: Promise<{ canchaId: string }>;
  searchParams: Promise<{ creado?: string }>;
}) {
  const { canchaId } = await params;
  const { creado } = await searchParams;
  const supabase = await createClient();

  const user = await usuarioActual();
  if (!user) return null;

  const { data: cancha } = await supabase
    .from("canchas")
    .select("id, nombre, admin_id")
    .eq("id", canchaId)
    .single();

  if (!cancha || cancha.admin_id !== user.id) notFound();

  const { data: misCanchas } = await supabase
    .from("canchas")
    .select("id, nombre")
    .eq("admin_id", user.id)
    .order("created_at", { ascending: true });

  const { data: reglas } = await supabase
    .from("reglas_horario")
    .select("id, dias_semana, hora_inicio, hora_fin, duracion_bloque_minutos, precio")
    .eq("cancha_id", canchaId)
    .eq("activa", true)
    .order("created_at");

  const hoy = hoyCR();
  const { data: slotsDesdeHoy } = await supabase
    .from("slots")
    .select("id, fecha, hora_inicio, hora_fin, precio, estado")
    .eq("cancha_id", canchaId)
    .gte("fecha", hoy)
    .lte("fecha", sumarDiasCR(hoy, 14))
    .order("fecha")
    .order("hora_inicio");
  const slots = (slotsDesdeHoy ?? []).filter((s) => !yaEmpezoCR(s.fecha, s.hora_inicio));

  return (
    <div className="grid max-w-lg grid-cols-1 gap-5 px-5 pt-[52px] pb-8 lg:px-0 lg:pt-0 lg:max-w-5xl lg:grid-cols-2 lg:items-start lg:gap-x-8">
      <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {/* Vuelve a donde estaba (Panel, Mis canchas, Horarios o Más); entrando directo, a Mis canchas. */}
            <BotonVolverAtras href="/admin/canchas" aria-label="Volver" />
            {/* El nombre ya está en el selector de abajo; en el título no cabía al lado del botón en un teléfono de 360–390 px. */}
            <h1 className="text-[24px] font-bold">
              Horarios<span className="sr-only"> — {cancha.nombre}</span>
            </h1>
          </div>
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/admin/canchas/${canchaId}/info`} />}>
            Info de la cancha
          </Button>
        </div>
        <SelectorCancha canchas={misCanchas ?? []} canchaActualId={canchaId} sufijoRuta="slots/nueva" />
      </div>

      {creado === "1" && <Aviso tono="exito">Horario creado.</Aviso>}

      <Card className="px-5 py-5">
        <ReglasHorario canchaId={canchaId} reglas={reglas ?? []} />
      </Card>

      <details className="rounded-card bg-card px-5 py-4">
        <summary className="cursor-pointer text-[16px] font-semibold">Agregar un horario suelto</summary>
        <div className="mt-4">
          <CrearSlotForm canchaId={canchaId} />
        </div>
      </details>

      </div>

      <section className="flex flex-col gap-3">
      <h2 className="mt-2 text-[19px] font-bold lg:mt-0">Próximos 14 días</h2>
      {(slots ?? []).length === 0 && <p className="text-[15px] text-muted-foreground">Todavía no hay horarios.</p>}
      {/* Agrupados por día: en el teléfono eran ~60 tarjetas seguidas, con el día repetido en cada una. */}
      {agruparPorDia(slots ?? []).map(([fecha, delDia]) => (
        <div key={fecha} className="flex flex-col gap-2">
          <h3 className="text-[15px] font-bold text-neutral-800">{primeraMayuscula(formatearDiaCorto(fecha, hoy))}</h3>
          <ul className="flex flex-col gap-2">
            {delDia.map((slot) => (
              <li key={slot.id}>
                <Card className="gap-2 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px]">
                      {formatearRangoHoras(slot.hora_inicio, slot.hora_fin)} · {formatearColones(slot.precio)}
                    </span>
                    <Badge className="shrink-0" variant={slot.estado === "disponible" ? "outline" : "secondary"}>
                      {etiquetaEstadoSlot(slot.estado)}
                    </Badge>
                  </div>
                  <AccionesSlot canchaId={canchaId} slotId={slot.id} estado={slot.estado} precio={slot.precio} />
                </Card>
              </li>
            ))}
          </ul>
        </div>
      ))}
      </section>
    </div>
  );
}

function agruparPorDia<T extends { fecha: string }>(slots: T[]): [string, T[]][] {
  const grupos = new Map<string, T[]>();
  for (const s of slots) {
    const lista = grupos.get(s.fecha) ?? [];
    lista.push(s);
    grupos.set(s.fecha, lista);
  }
  return [...grupos.entries()];
}
