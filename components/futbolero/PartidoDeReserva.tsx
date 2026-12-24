import Link from "@/components/shared/Enlace";
import { ChevronRight } from "lucide-react";
import type { createClient } from "@/lib/supabase/server";
import { resumenAsistencia } from "@/lib/equipos";
import { Card } from "@/components/ui/card";
import { FilaJugador } from "@/components/futbolero/FilaJugador";
import { RespuestaAsistencia } from "@/components/futbolero/RespuestaAsistencia";
import { AsociarEquipoForm } from "@/components/futbolero/AsociarEquipoForm";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Jugador #13: confirmar quién del equipo va al partido de esta reserva. */
export async function PartidoDeReserva({
  supabase,
  reservaId,
  userId,
  vigente,
  jugado,
}: {
  supabase: Supabase;
  reservaId: string;
  userId: string;
  vigente: boolean;
  jugado: boolean;
}) {
  // Reserva rechazada, vencida o cancelada: ese partido no va, así que no se
  // muestra la asistencia (antes decía "Confirmaron 2 de 10" como si se
  // hubiera jugado).
  if (!vigente) return null;
  const activa = !jugado;
  const { data: partido } = await supabase.from("partidos").select("id, equipo_id, cupo").eq("reserva_id", reservaId).maybeSingle();

  if (!partido) {
    if (!activa) return null;
    const { data: equipos } = await supabase.from("equipos").select("id, nombre").order("nombre");
    return (
      <Card className="mx-[22px] mb-6 gap-3 px-4 py-4">
        <h2 className="text-[17px] font-bold">¿Juegan con un equipo?</h2>
        {(equipos ?? []).length === 0 ? (
          <p className="text-[15px] text-neutral-800">
            <Link href={`/futbolero/equipos?reserva=${reservaId}`} className="font-semibold text-terracota-700 underline">
              Creá un equipo
            </Link>{" "}
            para que cada integrante confirme si viene.
          </p>
        ) : (
          <AsociarEquipoForm reservaId={reservaId} equipos={equipos ?? []} />
        )}
      </Card>
    );
  }

  const [{ data: equipo }, { data: asistencia }] = await Promise.all([
    supabase.from("equipos").select("nombre").eq("id", partido.equipo_id).single(),
    supabase.rpc("asistencia_de_partido", { p_partido_id: partido.id }),
  ]);
  const van = (asistencia ?? []).filter((a) => a.va === true).length;
  const mia = (asistencia ?? []).find((a) => a.user_id === userId)?.va ?? null;
  const foto = (p: string | null) => (p ? supabase.storage.from("avatares").getPublicUrl(p).data.publicUrl : null);
  const etiqueta = (va: boolean | null) => (va === true ? "Va" : va === false ? "No va" : "Sin responder");

  return (
    <Card className="mx-[22px] mb-6 gap-3 px-4 py-4">
      <div>
        <h2 className="text-[17px] font-bold">
          <Link href={`/futbolero/equipos/${partido.equipo_id}?reserva=${reservaId}`} className="-my-2 inline-flex min-h-11 items-center gap-1">
            {equipo?.nombre ?? "Equipo"}
            <ChevronRight className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
          </Link>
        </h2>
        <p className="text-[15px] text-neutral-800">{resumenAsistencia(partido.cupo, van, jugado)}</p>
      </div>
      {activa && <RespuestaAsistencia partidoId={partido.id} actual={mia} rutas={[`/futbolero/reservas/${reservaId}`]} />}
      <ul className="divide-y divide-border">
        {(asistencia ?? []).map((a) => (
          <FilaJugador key={a.user_id} id={a.user_id} nombre={a.nombre} fotoUrl={foto(a.foto_path)}>
            <span className="text-[14px] text-neutral-700">{etiqueta(a.va)}</span>
          </FilaJugador>
        ))}
      </ul>
    </Card>
  );
}
