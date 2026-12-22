import Link from "@/components/shared/Enlace";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { vencerReservasAlVuelo } from "@/lib/vencerAlVuelo";
import { agruparPorFecha, cargarAgenda } from "@/lib/admin/agenda";
import { avisoReservaCreada, DIAS_AGENDA } from "@/lib/admin/reservaManual";
import { hoyCR, sumarDiasCR, yaEmpezoCR } from "@/lib/fecha";
import { formatearColones, formatearDiaCorto, formatearRangoHoras, primeraMayuscula } from "@/lib/formato";
import { EstadoReservaBadge } from "@/components/shared/EstadoReservaBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Aviso } from "@/components/shared/Aviso";
import { BotonCancelarManual } from "../BotonCancelarManual";
import { BotonAsistencia } from "../BotonAsistencia";
import { CalendarDays } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { usuarioActual } from "@/lib/supabase/usuario";

const RANGOS = { proximos: { desde: 0, hasta: DIAS_AGENDA, texto: `Próximos ${DIAS_AGENDA} días` }, pasados: { desde: -14, hasta: -1, texto: "Últimos 14 días" } } as const;

// Dueño #12: todas las reservas activas y su estado. La columna "confirmó
// x horas antes" queda pendiente (DECISIÓN D1 en odd/tasks/fase-1-2.md).
export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ rango?: string; cancha?: string; creada?: string; cancelada?: string }>;
}) {
  const { rango: rangoParam, cancha, creada, cancelada } = await searchParams;
  const rango = rangoParam === "pasados" ? "pasados" : "proximos";
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const hoy = hoyCR();
  const { desde, hasta } = RANGOS[rango];
  // En paralelo: vencer solo cambia reservas, que cargarAgenda lee después.
  const [, { data: canchas }] = await Promise.all([
    vencerReservasAlVuelo(supabase),
    supabase.from("canchas").select("id, nombre").eq("admin_id", user.id).order("nombre"),
  ]);
  const filas = await cargarAgenda(supabase, user.id, sumarDiasCR(hoy, desde), sumarDiasCR(hoy, hasta), cancha ?? null);
  const grupos = agruparPorFecha(filas);
  if (rango === "pasados") grupos.reverse();

  const enlace = (r: string, c?: string | null) =>
    `/admin/reservas?rango=${r}${c ? `&cancha=${encodeURIComponent(c)}` : ""}`;

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold lg:text-[32px]">Reservas</h1>
        <Link href="/admin/reservas/nueva" className={buttonVariants({ size: "sm" })}>
          Agregar reserva
        </Link>
      </div>

      {creada && <Aviso tono="exito">{avisoReservaCreada(creada, hoy)}</Aviso>}
      {cancelada === "1" && <Aviso tono="exito">Reserva cancelada. El horario vuelve a estar libre en la app.</Aviso>}

      <nav className="flex flex-col gap-2 text-[15px]" aria-label="Filtros de agenda">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(RANGOS) as (keyof typeof RANGOS)[]).map((r) => (
            <Link
              key={r}
              href={enlace(r, cancha)}
              aria-current={r === rango ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 ${r === rango ? "border-brand bg-terracota-100 font-bold" : "border-border"}`}
            >
              {RANGOS[r].texto}
            </Link>
          ))}
        </div>
        {(canchas ?? []).length > 1 && (
          <div className="flex flex-wrap gap-2">
            <Link
              href={enlace(rango)}
              aria-current={!cancha ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 ${!cancha ? "border-brand bg-terracota-100 font-bold" : "border-border"}`}
            >
              Todas las canchas
            </Link>
            {(canchas ?? []).map((c) => (
              <Link
                key={c.id}
                href={enlace(rango, c.id)}
                aria-current={cancha === c.id ? "page" : undefined}
                className={`rounded-full border px-3 py-1.5 ${cancha === c.id ? "border-brand bg-terracota-100 font-bold" : "border-border"}`}
              >
                {c.nombre}
              </Link>
            ))}
          </div>
        )}
      </nav>

      {grupos.length === 0 ? (
        <EmptyState icono={CalendarDays} titulo="No hay reservas en este rango" descripcion="Cuando alguien reserve en estas fechas, la vas a ver acá." />
      ) : (
        grupos.map((g) => (
          <section key={g.fecha} className="flex flex-col gap-2">
            <h2 className="text-[17px] font-bold">{primeraMayuscula(formatearDiaCorto(g.fecha, hoy))}</h2>
            <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-card bg-card">
              {g.filas.map((f) => (
                <li key={f.reservaId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-bold">
                      {formatearRangoHoras(f.horaInicio, f.horaFin)} · {f.cliente}
                    </p>
                    <p className="text-[14px] text-neutral-700">
                      {f.canchaNombre} · {formatearColones(f.monto)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <EstadoReservaBadge estado={f.estado} />
                    {rango === "proximos" && f.manual && f.estado === "confirmada" && !yaEmpezoCR(g.fecha, f.horaInicio) && (
                      <BotonCancelarManual reservaId={f.reservaId} />
                    )}
                    {rango === "pasados" && f.estado === "confirmada" && <BotonAsistencia reservaId={f.reservaId} actual={f.asistencia} />}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
