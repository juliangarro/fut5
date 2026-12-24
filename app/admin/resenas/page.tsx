import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ListaResenas } from "@/components/shared/ListaResenas";
import { usuarioActual } from "@/lib/supabase/usuario";
import { BotonVolver } from "@/components/shared/BotonVolver";

export const metadata = { title: "Reseñas" };

// Dueño #3: ver las reseñas que dejan los jugadores en sus canchas.
export default async function ResenasAdminPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const { data: canchas } = await supabase.from("canchas").select("id, nombre").eq("admin_id", user.id);
  const listas = await Promise.all(
    (canchas ?? []).map(async (c) => {
      const { data } = await supabase.rpc("resenas_de_cancha", { p_cancha_id: c.id, p_limite: 50 });
      return (data ?? []).map((r) => ({ ...r, cancha: c.nombre }));
    })
  );
  const resenas = listas.flat().sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
      <div className="flex items-center gap-3">
        <BotonVolver href="/admin/mas" aria-label="Volver a Más" />
        <h1 className="text-2xl font-bold lg:text-[32px]">Reseñas</h1>
      </div>
      <ListaResenas resenas={resenas} vacio="Tus canchas todavía no tienen reseñas." />
    </div>
  );
}
