import Link from "@/components/shared/Enlace";
import { redirect } from "next/navigation";
import { ChevronRight, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { esUuid } from "@/lib/equipos";
import { EmptyState } from "@/components/shared/EmptyState";
import { Avatar } from "@/components/shared/Avatar";
import { Card } from "@/components/ui/card";
import { CrearEquipoForm } from "../CrearEquipoForm";
import { usuarioActual } from "@/lib/supabase/usuario";

export const metadata = { title: "Mis equipos" };

// Jugador #11a (odd/tasks/fase-1-2.md S13).
export default async function EquiposPage({ searchParams }: { searchParams: Promise<{ reserva?: string }> }) {
  const { reserva: pedida } = await searchParams;
  // Se vino a crear un equipo para esa reserva: la flecha y el alta vuelven ahí.
  const reserva = esUuid(pedida) ? pedida : undefined;
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const { data: equipos } = await supabase.from("equipos").select("id, nombre, descripcion, imagen_path, capitan_id").order("nombre");
  const img = (p: string | null) => (p ? supabase.storage.from("equipos").getPublicUrl(p).data.publicUrl : null);

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6">
      <div className="flex items-center gap-3">
        {reserva ? <BotonVolver href={`/futbolero/reservas/${reserva}`} aria-label="Volver a la reserva" /> : <BotonVolver href="/futbolero/perfil" aria-label="Volver al perfil" />}
        <h1 className="text-2xl font-bold">Mis equipos</h1>
      </div>

      {(equipos ?? []).length === 0 ? (
        <EmptyState icono={Shield} titulo="Todavía no estás en ningún equipo" descripcion="Creá uno o pedile el enlace a quien organiza para unirte." />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
          {(equipos ?? []).map((e) => (
            <li key={e.id}>
              <Link href={`/futbolero/equipos/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-accent">
                <Avatar nombre={e.nombre} fotoUrl={img(e.imagen_path)} className="size-11" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{e.nombre}</p>
                  <p className="truncate text-[14px] text-neutral-700">{e.capitan_id === user.id ? "Vos organizás este equipo" : (e.descripcion ?? "")}</p>
                </div>
                <ChevronRight className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Card className="gap-3 px-5 py-5">
        <h2 className="text-[17px] font-bold">Crear un equipo</h2>
        <CrearEquipoForm reserva={reserva} />
      </Card>
    </div>
  );
}
