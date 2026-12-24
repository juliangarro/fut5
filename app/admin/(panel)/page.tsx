import type { ReactNode } from "react";
import { ChevronRight, CircleCheck, LandPlot } from "lucide-react";
import Link from "@/components/shared/Enlace";
import { createClient } from "@/lib/supabase/server";
import { usuarioActual } from "@/lib/supabase/usuario";
import { vencerReservasAlVuelo } from "@/lib/vencerAlVuelo";
import { cargarHoras } from "@/lib/admin/agendaDia";
import { contarPendientes } from "@/lib/admin/contarPendientes";
import { partidosDeInicio, rutaDeHora, type HoraAgenda } from "@/lib/admin/horas";
import { hoyCR, sumarDiasCR } from "@/lib/fecha";
import { HoraFila } from "@/components/admin/HoraFila";
import { conArticulo, formatearColones, formatearFechaLarga, formatearHora, primeraMayuscula } from "@/lib/formato";
import { contar } from "@/lib/plural";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";

export const metadata = { title: "Inicio" };

// Inicio responde dos preguntas: ¿tengo pagos por revisar? y ¿quién juega hoy?
// Los números del negocio están en Más > Cómo va el negocio.
export default async function InicioAdminPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) return null;
  const hoy = hoyCR();
  const semana = Array.from({ length: 7 }, (_, i) => sumarDiasCR(hoy, i));

  const [{ data: perfil }, pendientes, { canchas, horas }] = await Promise.all([
    supabase.from("usuarios").select("nombre").eq("id", user.id).single(),
    contarPendientes(supabase, user.id),
    (async () => {
      const [{ data }] = await Promise.all([
        supabase.from("canchas").select("id, nombre").eq("admin_id", user.id).order("created_at", { ascending: true }),
        vencerReservasAlVuelo(supabase),
      ]);
      const canchas = data ?? [];
      return { canchas, horas: await cargarHoras(supabase, canchas.map((c) => c.id), semana) };
    })(),
  ]);

  const primerNombre = (perfil?.nombre ?? "").split(" ")[0];
  const { deHoy, entranHoy, proximo } = partidosDeInicio(horas, hoy);
  const nombreCancha = (id: string) => (canchas.length > 1 ? canchas.find((c) => c.id === id)?.nombre : undefined);

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-8 lg:max-w-2xl lg:px-0 lg:pt-0">
      <div>
        <p className="text-[15px] font-semibold text-neutral-700">{primeraMayuscula(formatearFechaLarga(hoy))}</p>
        <h1 className="text-[32px] font-bold break-words">Buenas{primerNombre && `, ${primerNombre}`}</h1>
      </div>

      {canchas.length === 0 ? (
        <EmptyState
          icono={LandPlot}
          titulo="Todavía no tenés canchas"
          descripcion="Creá la primera para empezar a recibir reservas."
          accion={{ texto: "Crear cancha", href: "/admin/canchas/nueva" }}
        />
      ) : (
        <>
          <Pagos total={pendientes} />
          <section className="flex flex-col gap-2 rounded-panel bg-card px-5 py-5">
            <h2 className="text-[20px] font-bold">Hoy juegan</h2>
            {deHoy.length > 0 ? (
              <>
                <ul className="flex flex-col divide-y divide-border">
                  {deHoy.map((h) => (
                    <Partido key={h.slotId} hora={h} cancha={nombreCancha(h.canchaId)} />
                  ))}
                </ul>
                <p className="text-[16px] text-neutral-800">Hoy entran {formatearColones(entranHoy)} confirmados</p>
              </>
            ) : horas.length === 0 ? (
              <>
                <p className="text-[16px] text-neutral-800">Todavía no hay horas para alquilar esta semana.</p>
                <EnlaceBoton href={canchas.length === 1 ? `/admin/canchas/${canchas[0].id}` : "/admin/canchas"}>Poner el horario</EnlaceBoton>
              </>
            ) : (
              <p className="text-[16px] text-neutral-800">
                Hoy no hay partidos confirmados.
                {proximo?.reserva && (
                  <>
                    <br />
                    El próximo:{" "}
                    <Link href={rutaDeHora(proximo)} className="font-semibold break-words text-terracota-700 underline-offset-4 hover:underline">
                      {formatearFechaLarga(proximo.fecha).split(" de ")[0]} a {conArticulo(formatearHora(proximo.horaInicio))}, {proximo.reserva.cliente}
                    </Link>
                  </>
                )}
              </p>
            )}
            {horas.length > 0 && <EnlaceBoton href="/admin/agenda">Ver agenda</EnlaceBoton>}
          </section>
        </>
      )}
    </div>
  );
}

function Pagos({ total }: { total: number }) {
  if (total === 0) {
    return (
      <p className="flex items-center gap-3 rounded-panel bg-sage-100 px-5 py-4 text-[18px] font-semibold text-sage-900">
        <CircleCheck className="size-6 shrink-0" aria-hidden="true" />
        No hay pagos por revisar
      </p>
    );
  }
  return (
    <Link
      href="/admin/validaciones"
      className="flex flex-col gap-4 rounded-panel border border-terracota-300 bg-terracota-100 px-5 py-5 text-terracota-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="text-[22px] leading-tight font-bold">Tenés {contar(total, "pago")} por revisar</span>
      <span className={buttonVariants({ size: "lg" })}>Revisar</span>
    </Link>
  );
}

function Partido({ hora: h, cancha }: { hora: HoraAgenda; cancha?: string }) {
  return (
    <li>
      <Link href={rutaDeHora(h)} className="-mx-2 flex items-center gap-4 rounded-slot px-2 py-3 hover:bg-accent">
        <HoraFila hora={h.horaInicio} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold break-words">{h.reserva?.cliente}</span>
          {cancha && <span className="block text-[15px] text-neutral-800">{cancha}</span>}
        </span>
        <ChevronRight className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
      </Link>
    </li>
  );
}

function EnlaceBoton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-2")}>
      {children}
      <ChevronRight aria-hidden="true" />
    </Link>
  );
}
