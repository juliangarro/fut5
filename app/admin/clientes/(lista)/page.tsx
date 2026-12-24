import Link from "@/components/shared/Enlace";
import { redirect } from "next/navigation";
import { ChevronRight, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { clientesQueDejaronDeVenir, tasaAusencia } from "@/lib/admin/clientes";
import { hoyCR } from "@/lib/fecha";
import { formatearColones, formatearFechaLarga } from "@/lib/formato";
import { EmptyState } from "@/components/shared/EmptyState";
import { usuarioActual } from "@/lib/supabase/usuario";
import { BotonVolver } from "@/components/shared/BotonVolver";

export const metadata = { title: "Clientes" };

// Dueño #6, #11 y #5 (odd/tasks/fase-1-2.md S15).
export default async function ClientesPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const [{ data: clientes }, { data: equipos }] = await Promise.all([
    supabase.rpc("clientes_de_admin"),
    supabase.rpc("equipos_frecuentes_de_admin"),
  ]);
  const lista = clientes ?? [];
  const inactivos = clientesQueDejaronDeVenir(lista, hoyCR());

  if (lista.length === 0) {
    return (
      <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
        <div className="flex items-center gap-3">
          <BotonVolver href="/admin/mas" aria-label="Volver a Más" />
          <h1 className="text-2xl font-bold lg:text-[32px]">Clientes</h1>
        </div>
        <EmptyState icono={Users} titulo="Todavía no tenés clientes" descripcion="Acá vas a ver quién reserva más apenas haya reservas confirmadas." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
      <div className="flex items-center gap-3">
        <BotonVolver href="/admin/mas" aria-label="Volver a Más" />
        <h1 className="text-2xl font-bold lg:text-[32px]">Clientes</h1>
      </div>

      {inactivos.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-[17px] font-bold">Dejaron de venir (más de 2 semanas)</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
            {inactivos.map((c) => (
              <li key={c.clave}>
                <Link href={`/admin/clientes/${encodeURIComponent(c.clave)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-accent">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words">{c.nombre}</span>
                    <span className="block text-[14px] text-neutral-700">Última vez: {formatearFechaLarga(c.ultima_fecha)}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-[17px] font-bold">Quiénes reservan más</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
          {lista.slice(0, 50).map((c) => {
            const tasa = tasaAusencia(c);
            return (
              <li key={c.clave}>
                <Link href={`/admin/clientes/${encodeURIComponent(c.clave)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-accent">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {c.nombre}
                      {c.manual && <span className="font-normal text-neutral-700"> (fuera de la app)</span>}
                    </p>
                    <p className="text-[14px] text-neutral-700">
                      {c.confirmadas} {c.confirmadas === 1 ? "reserva" : "reservas"} · {formatearColones(Number(c.monto_total))}
                      {tasa !== null && c.ausencias > 0 && ` · faltó ${c.ausencias} (${tasa}%)`}
                    </p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {(equipos ?? []).length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-[17px] font-bold">Equipos que más juegan</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
            {(equipos ?? []).map((e) => (
              <li key={e.equipo_id} className="flex justify-between gap-3 px-4 py-3">
                <span className="font-semibold">{e.nombre}</span>
                <span className="text-[14px] text-neutral-700">
                  {e.partidos} {e.partidos === 1 ? "partido" : "partidos"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
