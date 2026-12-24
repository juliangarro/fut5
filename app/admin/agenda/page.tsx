import { redirect } from "next/navigation";
import { LandPlot } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { usuarioActual } from "@/lib/supabase/usuario";
import { vencerReservasAlVuelo } from "@/lib/vencerAlVuelo";
import { hoyCR } from "@/lib/fecha";
import { cargarHoras } from "@/lib/admin/agendaDia";
import { diasDeLaTira, enRangoDeAgenda, esFechaValida } from "@/lib/admin/horas";
import { AgendaDia } from "@/components/admin/AgendaDia";
import { EmptyState } from "@/components/shared/EmptyState";
import { MARCO } from "@/components/shared/Carga";

export const metadata = { title: "Agenda" };

// Horarios y Reservas en una sola pantalla, un día y una cancha a la vez
// (odd/tasks/pantallas-dueno.md S1).
export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { dia } = await searchParams;
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  // Vencer va antes de leer las horas: libera las que quedaron sin pagar.
  const [, { data: canchas }] = await Promise.all([
    vencerReservasAlVuelo(supabase),
    supabase.from("canchas").select("id, nombre").eq("admin_id", user.id).order("created_at", { ascending: true }),
  ]);

  if (!canchas?.length) {
    return (
      <div className={MARCO}>
        <h1 className="text-2xl font-bold lg:text-[32px]">Agenda</h1>
        <EmptyState
          icono={LandPlot}
          titulo="Todavía no tenés canchas"
          descripcion="Creá tu cancha para empezar a recibir reservas."
          accion={{ texto: "Crear cancha", href: "/admin/canchas/nueva" }}
        />
      </div>
    );
  }

  const hoy = hoyCR();
  const fechas = diasDeLaTira(hoy);
  if (typeof dia === "string" && esFechaValida(dia) && enRangoDeAgenda(dia, hoy) && !fechas.includes(dia)) fechas.push(dia);
  const horas = await cargarHoras(supabase, canchas.map((c) => c.id), fechas);

  return <AgendaDia canchas={canchas} horas={horas} fechas={fechas} hoy={hoy} />;
}
