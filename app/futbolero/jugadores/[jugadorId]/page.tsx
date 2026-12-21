import { notFound, redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { etiquetaPosicion } from "@/lib/perfil";
import { Avatar } from "@/components/shared/Avatar";
import { BotonVolverAtras } from "@/components/shared/BotonVolverAtras";
import { BotonAmistad } from "@/components/futbolero/BotonAmistad";
import { usuarioActual } from "@/lib/supabase/usuario";

// Perfil de otro jugador, respetando su privacidad (jugador #2c).
export default async function PerfilJugadorPage({ params }: { params: Promise<{ jugadorId: string }> }) {
  const { jugadorId } = await params;
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");
  if (jugadorId === user.id) redirect("/futbolero/perfil");

  const { data } = await supabase.rpc("perfil_de_jugador", { p_id: jugadorId });
  const jugador = data?.[0];
  if (!jugador) notFound();

  const { data: contactos } = await supabase.rpc("mis_contactos");
  const relacion = (contactos ?? []).find((c) => c.otro_id === jugadorId);
  const fotoUrl = jugador.foto_path ? supabase.storage.from("avatares").getPublicUrl(jugador.foto_path).data.publicUrl : null;

  return (
    <div className="flex flex-col gap-6 px-5 pt-[52px] pb-6">
      <BotonVolverAtras href="/futbolero/amigos" aria-label="Volver" />
      <div className="flex flex-col items-center gap-3">
        <Avatar nombre={jugador.nombre} fotoUrl={fotoUrl} className="size-24 text-3xl" />
        <h1 className="text-2xl font-bold">{jugador.nombre}</h1>
        {jugador.detalle_visible ? (
          <p className="text-[15px] text-neutral-800">{etiquetaPosicion(jugador.posicion) ?? "Posición sin definir"}</p>
        ) : (
          <p className="flex items-center gap-1.5 text-[15px] text-neutral-700">
            <Lock className="size-4" /> Perfil visible solo para sus amigos
          </p>
        )}
        <div className="flex gap-2">
          {!relacion && <BotonAmistad accion="enviar" jugadorId={jugadorId} />}
          {relacion?.estado === "pendiente" && relacion.la_pedi_yo && <BotonAmistad accion="cancelar" amistadId={relacion.amistad_id} />}
          {relacion?.estado === "pendiente" && !relacion.la_pedi_yo && <BotonAmistad accion="aceptar" amistadId={relacion.amistad_id} />}
          {relacion?.estado === "aceptada" && <BotonAmistad accion="quitar" amistadId={relacion.amistad_id} />}
        </div>
      </div>
    </div>
  );
}
