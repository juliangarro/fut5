import Link from "@/components/shared/Enlace";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/shared/Avatar";
import { BotonUnirse } from "./BotonUnirse";
import { usuarioActual } from "@/lib/supabase/usuario";

// Enlace de invitación a un equipo (jugador #N3). Sin sesión, el proxy
// manda a /login?next=… y vuelve acá después de entrar.
export default async function UnirsePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect(`/login?next=/futbolero/unirse/${token}`);

  const { data } = await supabase.rpc("equipo_por_invitacion", { p_token: token });
  const equipo = data?.[0];
  if (!equipo) notFound();
  if (equipo.ya_soy_miembro) redirect(`/futbolero/equipos/${equipo.id}`);
  const img = equipo.imagen_path ? supabase.storage.from("equipos").getPublicUrl(equipo.imagen_path).data.publicUrl : null;

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-4 px-5 pt-[72px] pb-6 text-center">
      <Avatar nombre={equipo.nombre} fotoUrl={img} className="size-24 text-3xl" />
      <h1 className="text-2xl font-bold">Te invitaron a {equipo.nombre}</h1>
      {equipo.descripcion && <p className="text-[15px] text-neutral-800">{equipo.descripcion}</p>}
      <p className="text-[15px] text-neutral-700">
        {equipo.miembros} {equipo.miembros === 1 ? "integrante" : "integrantes"}
      </p>
      <BotonUnirse token={token} />
      <Link href="/futbolero" className="text-[15px] font-semibold text-terracota-700">
        Ahora no
      </Link>
    </div>
  );
}
