import { redirect } from "next/navigation";
import { Search, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilaJugador } from "@/components/futbolero/FilaJugador";
import { BotonAmistad } from "@/components/futbolero/BotonAmistad";
import { usuarioActual } from "@/lib/supabase/usuario";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Amigos" };

// Jugador #3 (odd/tasks/fase-1-2.md S12): buscar amigos, enviar y aceptar solicitudes.
export default async function AmigosPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const foto = (path: string | null) => (path ? supabase.storage.from("avatares").getPublicUrl(path).data.publicUrl : null);
  const { data: contactos } = await supabase.rpc("mis_contactos");
  const { data: resultados } = q.trim().length >= 2 ? await supabase.rpc("buscar_jugadores", { p_q: q }) : { data: null };
  const relacion = new Map((contactos ?? []).map((c) => [c.otro_id, c]));

  const recibidas = (contactos ?? []).filter((c) => c.estado === "pendiente" && !c.la_pedi_yo);
  const enviadas = (contactos ?? []).filter((c) => c.estado === "pendiente" && c.la_pedi_yo);
  const amigos = (contactos ?? []).filter((c) => c.estado === "aceptada");

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6">
      <div className="flex items-center gap-3">
        <BotonVolver href="/futbolero/perfil" aria-label="Volver al perfil" />
        <h1 className="text-2xl font-bold">Amigos</h1>
      </div>

      <form className="flex h-[50px] items-center gap-2 rounded-full bg-card px-4" role="search">
        <Search className="size-[18px] shrink-0 text-neutral-600" />
        <label htmlFor="buscar-jugadores" className="sr-only">
          Buscar jugadores
        </label>
        <input
          id="buscar-jugadores"
          name="q"
          defaultValue={q}
          type="search"
          placeholder="Buscá por nombre"
          minLength={2}
          className="h-full w-full bg-transparent text-base outline-none"
        />
        {/* Sin botón, la búsqueda solo arrancaba con Enter y en escritorio
            parecía no hacer nada. */}
        <Button type="submit" size="sm" className="shrink-0">
          Buscar
        </Button>
      </form>

      {resultados && (
        <section className="flex flex-col gap-2">
          <h2 className="text-[17px] font-bold">Resultados</h2>
          {resultados.length === 0 ? (
            <p className="text-[15px] text-neutral-700">No encontramos jugadores con ese nombre.</p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
              {resultados.map((j) => {
                const r = relacion.get(j.id);
                return (
                  <FilaJugador key={j.id} id={j.id} nombre={j.nombre} fotoUrl={foto(j.foto_path)}>
                    {!r && <BotonAmistad accion="enviar" jugadorId={j.id} />}
                    {r?.estado === "aceptada" && <span className="text-[14px] text-neutral-700">Amigos</span>}
                    {r?.estado === "pendiente" && r.la_pedi_yo && <span className="text-[14px] text-neutral-700">Solicitud enviada</span>}
                    {r?.estado === "pendiente" && !r.la_pedi_yo && <BotonAmistad accion="aceptar" amistadId={r.amistad_id} />}
                  </FilaJugador>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {recibidas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-[17px] font-bold">Solicitudes recibidas</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
            {recibidas.map((c) => (
              <FilaJugador key={c.amistad_id} id={c.otro_id} nombre={c.nombre} fotoUrl={foto(c.foto_path)}>
                <BotonAmistad accion="aceptar" amistadId={c.amistad_id} />
                <BotonAmistad accion="rechazar" amistadId={c.amistad_id} />
              </FilaJugador>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-[17px] font-bold">Mis amigos</h2>
        {amigos.length === 0 ? (
          <EmptyState icono={Users} titulo="Todavía no tenés amigos en la app" descripcion="Buscalos por nombre y mandales una solicitud." />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
            {amigos.map((c) => (
              <FilaJugador key={c.amistad_id} id={c.otro_id} nombre={c.nombre} fotoUrl={foto(c.foto_path)} />
            ))}
          </ul>
        )}
      </section>

      {enviadas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-[17px] font-bold">Solicitudes enviadas</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
            {enviadas.map((c) => (
              <FilaJugador key={c.amistad_id} id={c.otro_id} nombre={c.nombre} fotoUrl={foto(c.foto_path)}>
                <BotonAmistad accion="cancelar" amistadId={c.amistad_id} />
              </FilaJugador>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
