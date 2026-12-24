import Link from "@/components/shared/Enlace";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { esUuid, faltan } from "@/lib/equipos";
import { hoyCR } from "@/lib/fecha";
import { formatearDiaCorto, formatearRangoHoras } from "@/lib/formato";
import { Avatar } from "@/components/shared/Avatar";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { Card } from "@/components/ui/card";
import { FilaJugador } from "@/components/futbolero/FilaJugador";
import { RespuestaAsistencia } from "@/components/futbolero/RespuestaAsistencia";
import { BotonQuitarMiembro, ImagenEquipo, InvitarEquipo } from "@/components/futbolero/AccionesEquipo";
import { usuarioActual } from "@/lib/supabase/usuario";

// Jugador #11a, #13 y #N3 (odd/tasks/fase-1-2.md S13, S14).
export default async function EquipoPage({
  params,
  searchParams,
}: {
  params: Promise<{ equipoId: string }>;
  /** `reserva`: se llegó desde esa reserva, y ahí vuelve la flecha. */
  searchParams: Promise<{ reserva?: string }>;
}) {
  const [{ equipoId }, { reserva }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const { data: equipo } = await supabase
    .from("equipos")
    .select("id, nombre, descripcion, imagen_path, capitan_id, token_invitacion")
    .eq("id", equipoId)
    .maybeSingle();
  if (!equipo) notFound();

  const [{ data: miembros }, { data: partidos }] = await Promise.all([
    supabase.rpc("miembros_de_equipo", { p_equipo_id: equipoId }),
    supabase.rpc("partidos_de_equipo", { p_equipo_id: equipoId }),
  ]);
  const hoy = hoyCR();
  const proximos = (partidos ?? []).filter((p) => p.fecha >= hoy && ["creada", "pendiente_validacion", "confirmada"].includes(p.estado_reserva));
  // La reserva solo la puede abrir quien la hizo (RLS): el enlace sale solo para esa persona.
  const { data: mias } = proximos.length
    ? await supabase.from("reservas").select("id").eq("futbolero_id", user.id).in("id", proximos.map((p) => p.reserva_id))
    : { data: [] };
  const esMia = new Set((mias ?? []).map((r) => r.id));
  const esCapitan = equipo.capitan_id === user.id;

  const h = await headers();
  const host = h.get("host") ?? "";
  const origen = `${host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https"}://${host}`;
  const urlInvitacion = `${origen}/futbolero/unirse/${equipo.token_invitacion}`;
  const foto = (p: string | null, bucket = "avatares") => (p ? supabase.storage.from(bucket).getPublicUrl(p).data.publicUrl : null);
  const ruta = `/futbolero/equipos/${equipoId}`;

  const avatarEquipo = <Avatar nombre={equipo.nombre} fotoUrl={foto(equipo.imagen_path, "equipos")} className="size-20 text-2xl" />;

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6">
      {reserva && esUuid(reserva) ? (
        <BotonVolver href={`/futbolero/reservas/${reserva}`} aria-label="Volver a la reserva" />
      ) : (
        <BotonVolver href="/futbolero/equipos" aria-label="Volver a mis equipos" />
      )}
      <div className="flex flex-col items-center gap-2 text-center">
        {esCapitan ? <ImagenEquipo equipoId={equipoId}>{avatarEquipo}</ImagenEquipo> : avatarEquipo}
        <h1 className="text-2xl font-bold">{equipo.nombre}</h1>
        {equipo.descripcion && <p className="text-[15px] text-neutral-800">{equipo.descripcion}</p>}
      </div>

      <Card className="gap-3 px-5 py-4">
        <h2 className="text-[17px] font-bold">Invitar al equipo</h2>
        <InvitarEquipo nombre={equipo.nombre} url={urlInvitacion} esCapitan={esCapitan} equipoId={equipoId} />
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="text-[17px] font-bold">Próximos partidos</h2>
        {proximos.length === 0 ? (
          <p className="text-[15px] text-neutral-700">
            Todavía no hay. Quien reserve puede sumar al equipo desde{" "}
            <Link href="/futbolero/reservas" className="font-semibold text-terracota-700 underline">
              su reserva
            </Link>
            .
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {proximos.map((p) => (
              <li key={p.partido_id}>
                <Card className="gap-2 px-4 py-3">
                  <p className="font-bold">
                    {formatearDiaCorto(p.fecha, hoy)} · {formatearRangoHoras(p.hora_inicio, p.hora_fin)}
                  </p>
                  <p className="text-[15px] text-neutral-800">
                    {p.cancha} · Van {p.van} de {p.cupo}
                    {faltan(p.cupo, p.van) > 0 ? ` · faltan ${faltan(p.cupo, p.van)}` : " · ¡completos!"}
                  </p>
                  <RespuestaAsistencia partidoId={p.partido_id} actual={p.mi_respuesta} rutas={[ruta]} />
                  {esMia.has(p.reserva_id) && (
                    <Link href={`/futbolero/reservas/${p.reserva_id}`} className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-terracota-700">
                      Ver mi reserva
                    </Link>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-[17px] font-bold">Integrantes ({(miembros ?? []).length})</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
          {(miembros ?? []).map((m) => (
            <FilaJugador key={m.user_id} id={m.user_id} nombre={m.nombre} fotoUrl={foto(m.foto_path)}>
              {m.rol === "capitan" && <span className="text-[14px] text-neutral-700">Organiza</span>}
              {m.rol !== "capitan" && m.user_id === user.id && <BotonQuitarMiembro equipoId={equipoId} userId={m.user_id} texto="Salir" />}
              {m.rol !== "capitan" && esCapitan && <BotonQuitarMiembro equipoId={equipoId} userId={m.user_id} texto="Quitar" />}
            </FilaJugador>
          ))}
        </ul>
      </section>
    </div>
  );
}
