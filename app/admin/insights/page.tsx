import type { ReactNode } from "react";
import Link from "@/components/shared/Enlace";
import { ChevronDown, Download, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { calcularInsights, horaMasLlena, PERIODOS, variacionPorcentual, type PeriodoKey } from "@/lib/insights";
import { calcularInsightsPro } from "@/lib/insightsPro";
import { nivelDeAcceso } from "@/lib/suscripciones";
import { StatCard } from "@/components/shared/StatCard";
import { OcupacionHeatmap } from "@/components/admin/OcupacionHeatmap";
import { IngresosTrend } from "@/components/admin/IngresosTrend";
import { Aviso } from "@/components/shared/Aviso";
import { Card } from "@/components/ui/card";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { claseChip } from "@/components/admin/chips";
import { conArticulo, formatearColones, formatearHoraEnPunto, formatearPuntaje, primeraMayuscula } from "@/lib/formato";
import { contar } from "@/lib/plural";
import { usuarioActual } from "@/lib/supabase/usuario";

const ETIQUETAS_PERIODO: Record<PeriodoKey, string> = {
  "7": "Una semana",
  "30": "Un mes",
  "90": "3 meses",
};

// getDay(): 0=domingo..6=sábado — mismo orden que usan lib/insights.ts
// (heatmap) y lib/insightsPro.ts (tendenciasDemanda).
const DIAS_LARGOS_DOM = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export const metadata = { title: "Cómo va el negocio" };

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const { periodo } = await searchParams;
  const periodoKey: PeriodoKey = periodo === "7" || periodo === "90" ? periodo : "30";
  const dias = PERIODOS[periodoKey];

  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) return null;

  // nivelDeAcceso no depende de las canchas, y el dashboard base y el Pro
  // tampoco dependen entre sí: todo lo que puede ir en paralelo, va.
  const [{ data: canchas }, nivel] = await Promise.all([
    supabase.from("canchas").select("id").eq("admin_id", user.id),
    nivelDeAcceso(supabase, user.id),
  ]);
  const canchaIds = (canchas ?? []).map((c) => c.id);
  const esPro = nivel !== "gratis";

  const [datos, datosPro] = await Promise.all([
    calcularInsights(supabase, canchaIds, dias),
    esPro ? calcularInsightsPro(supabase, canchaIds, dias) : Promise.resolve(null),
  ]);
  const masLlena = horaMasLlena(datos.heatmap);

  // Insights Pro (plan-monetizacion-admin.md sección 2/3): el dashboard
  // base de arriba es gratis para todos — esto es lo único gateado detrás
  // de nivelDeAcceso. Sin fila en `suscripciones` = 'gratis', mismo
  // criterio que el resto del gating (lib/suscripciones.ts).

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-8 lg:px-0 lg:pt-0">
      <div className="flex items-center gap-3">
        <BotonVolver href="/admin/mas" aria-label="Volver a Más" />
        <h1 className="text-2xl font-bold lg:text-[32px]">Cómo va el negocio</h1>
      </div>
      <nav aria-label="Período" className="flex flex-wrap gap-2">
        {(Object.keys(PERIODOS) as PeriodoKey[]).map((key) => (
          <Link
            key={key}
            href={`/admin/insights?periodo=${key}`}
            replace
            aria-current={key === periodoKey ? "true" : undefined}
            className={claseChip(key === periodoKey)}
          >
            {ETIQUETAS_PERIODO[key]}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Entraron" value={formatearColones(datos.ingresos)} delta={variacionPorcentual(datos.ingresos, datos.ingresosPeriodoAnterior)} />
        <StatCard label="Se alquiló" value={`${datos.ocupacionPct.toFixed(0)}%`} detalle="de las horas" />
        <StatCard
          label="Tu hora más llena"
          value={masLlena ? formatearHoraEnPunto(masLlena.hora) : "—"}
          detalle={masLlena ? primeraMayuscula(DIAS_LARGOS_DOM[masLlena.dia]) : "Todavía no hay una"}
        />
        <StatCard label="Se cancelaron" value={`${datos.tasaCancelacionPct.toFixed(0)}%`} detalle="de las reservas" />
      </div>

      <div className="flex flex-col divide-y divide-border overflow-hidden rounded-panel bg-card">
        <Desplegable titulo="Mapa de horas">
          <OcupacionHeatmap datos={datos.heatmap} />
        </Desplegable>
        <Desplegable titulo="Ingresos por semana">
          <IngresosTrend datos={datos.ingresosPorSemana} />
        </Desplegable>
        <Desplegable titulo="Calificación y clientes que vuelven">
          <div className="flex flex-col gap-3 text-[16px]">
            <p>
              {datos.ratingPromedio !== null
                ? `★ ${formatearPuntaje(datos.ratingPromedio)} en ${contar(datos.totalCalificaciones, "reseña")}`
                : "Sin reseñas en este período."}
            </p>
            {datos.clientesTop.length === 0 ? (
              <p className="text-neutral-800">Todavía no hay clientes con reservas confirmadas en este período.</p>
            ) : (
              <>
                {datos.proporcionRecurrentesPct !== null && <p>{datos.proporcionRecurrentesPct.toFixed(0)}% de tus clientes ya volvió.</p>}
                <ul className="flex flex-col divide-y divide-border">
                  {datos.clientesTop.map((c) => (
                    <li key={c.futboleroId} className="flex items-center justify-between gap-3">
                      <Link href={`/admin/clientes/${c.futboleroId}`} className="inline-flex min-h-11 min-w-0 items-center font-semibold break-words text-terracota-700 underline-offset-4 hover:underline">
                        {c.nombre}
                      </Link>
                      <span className="shrink-0 text-neutral-800">{contar(c.reservasConfirmadas, "reserva")}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </Desplegable>
        <a href={`/api/insights/exportar?periodo=${periodoKey}`} className="flex min-h-[60px] items-center justify-between gap-3 px-5 text-[17px] font-semibold hover:bg-accent">
          Descargar para Excel
          <Download className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
        </a>
      </div>

      {!esPro && (
        <Card className="gap-2 px-6 py-[22px]">
          <div className="flex items-center gap-2">
            <Lock className="size-[18px] text-muted-foreground" />
            <h2 className="text-[19px] font-bold">Insights Pro</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Horario más rentable, comparación anónima con el promedio de la plataforma, alertas
            proactivas (comprobantes demorados, caídas de ocupación) y predicción simple de demanda —
            disponible en el plan Pro.
          </p>
        </Card>
      )}

      {datosPro && (
        <>
          {datosPro.comprobantesDemorados > 0 && (
            <Aviso tono="atencion">
              {datosPro.comprobantesDemorados} comprobante
              {datosPro.comprobantesDemorados > 1 ? "s" : ""} llevan más de 20 minutos sin validar.
            </Aviso>
          )}

          {datosPro.alertaOcupacion && (
            <Aviso tono="atencion">
              Tu ocupación bajó {datosPro.alertaOcupacion.caidaPct.toFixed(0)} puntos esta semana (
              {datosPro.alertaOcupacion.actualPct.toFixed(0)}% vs.{" "}
              {datosPro.alertaOcupacion.anteriorPct.toFixed(0)}% la semana pasada).
            </Aviso>
          )}

          <Card className="gap-4 px-6 py-[22px]">
            <h2 className="text-[19px] font-bold">Ingreso por franja horaria</h2>
            <IngresosTrend datos={datosPro.ingresoPorHora} />
            {datosPro.horaMasRentable && (
              <p className="text-sm text-neutral-800">
                Tu franja más rentable es la de {conArticulo(formatearHoraEnPunto(datosPro.horaMasRentable.hora))}, con{" "}
                {formatearColones(datosPro.horaMasRentable.ingresos)} en el período.
              </p>
            )}
            {datosPro.horaMenosOcupada && (
              <p className="text-sm text-neutral-800">
                La de {conArticulo(formatearHoraEnPunto(datosPro.horaMenosOcupada.hora))} es tu franja con menos ocupación (
                {datosPro.horaMenosOcupada.ocupacionPct.toFixed(0)}%) — candidata a bajar de precio para
                llenarla.
              </p>
            )}
          </Card>

          {datosPro.benchmarkOcupacion && (
            <Card className="gap-1.5 px-6 py-[22px]">
              <h2 className="text-[19px] font-bold">Comparación con la plataforma</h2>
              <p className="text-sm text-neutral-800">
                Tu ocupación es {datos.ocupacionPct.toFixed(0)}%, contra un promedio de{" "}
                {datosPro.benchmarkOcupacion.ocupacionPromedioPct.toFixed(0)}% en otras{" "}
                {datosPro.benchmarkOcupacion.canchasEnMuestra} canchas de la plataforma en este período.
              </p>
            </Card>
          )}

          {datosPro.tendenciasDemanda.length > 0 && (
            <Card className="gap-2 px-6 py-[22px]">
              <h2 className="text-[19px] font-bold">Demanda en crecimiento</h2>
              <ul className="flex flex-col gap-1.5">
                {datosPro.tendenciasDemanda.map((t) => (
                  <li key={`${t.diaSemana}-${t.hora}`} className="text-sm text-neutral-800">
                    Los {DIAS_LARGOS_DOM[t.diaSemana]} a {conArticulo(formatearHoraEnPunto(t.hora))} vienen creciendo (+
                    {t.crecimientoPct.toFixed(0)}% últimas 3 semanas) — considerá agregar otro horario.
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function Desplegable({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-3 px-5 text-[17px] font-semibold hover:bg-accent [&::-webkit-details-marker]:hidden">
        {titulo}
        <ChevronDown className="size-5 shrink-0 text-neutral-700 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-5 pt-1 pb-5">{children}</div>
    </details>
  );
}
