import { formatearTelefono } from "@/lib/telefono";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { tasaAusencia } from "@/lib/admin/clientes";
import { hoyCR } from "@/lib/fecha";
import { formatearColones, formatearDiaCorto, formatearRangoHoras } from "@/lib/formato";
import { BotonVolverAtras } from "@/components/shared/BotonVolverAtras";
import Link from "@/components/shared/Enlace";
import { enRangoDeAgenda, rutaDeHora } from "@/lib/admin/horas";
import { EstadoReservaBadge } from "@/components/shared/EstadoReservaBadge";
import { StatCard } from "@/components/shared/StatCard";
import { usuarioActual } from "@/lib/supabase/usuario";

// Dueño #11: ficha del cliente con su historial de reservas y pagos.
export default async function FichaClientePage({ params }: { params: Promise<{ clave: string }> }) {
  const clave = decodeURIComponent((await params).clave);
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const { data: clientes } = await supabase.rpc("clientes_de_admin");
  const cliente = (clientes ?? []).find((c) => c.clave === clave);
  if (!cliente) notFound();

  const { data: canchas } = await supabase.from("canchas").select("id, nombre").eq("admin_id", user.id);
  const nombreCancha = new Map((canchas ?? []).map((c) => [c.id, c.nombre]));
  const { data: slots } = (canchas ?? []).length
    ? await supabase.from("slots").select("id, cancha_id, fecha, hora_inicio, hora_fin").in("cancha_id", [...nombreCancha.keys()])
    : { data: [] };
  const slotPorId = new Map((slots ?? []).map((s) => [s.id, s]));

  let q = supabase.from("reservas").select("id, slot_id, estado, monto, asistencia, origen, cliente_nombre, cliente_telefono");
  q = cliente.futbolero_id ? q.eq("futbolero_id", cliente.futbolero_id) : q.eq("origen", "manual").is("futbolero_id", null);
  const { data: reservas } = await q.in("slot_id", [...slotPorId.keys()]);

  const historial = (reservas ?? [])
    .filter((r) => cliente.futbolero_id || `manual:${(r.cliente_nombre ?? "").toLowerCase()}:${r.cliente_telefono ?? ""}` === clave)
    .flatMap((r) => {
      const s = slotPorId.get(r.slot_id);
      return s ? [{ ...r, ...s, cancha: nombreCancha.get(s.cancha_id) ?? "" }] : [];
    })
    .sort((a, b) => (b.fecha + b.hora_inicio).localeCompare(a.fecha + a.hora_inicio));

  const hoy = hoyCR();
  const tasa = tasaAusencia(cliente);

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
      <div className="flex items-center gap-3">
        <BotonVolverAtras href="/admin/clientes" aria-label="Volver" />
        <div>
          <h1 className="text-2xl font-bold">{cliente.nombre}</h1>
          {cliente.telefono && <p className="text-[15px] text-neutral-700">{formatearTelefono(cliente.telefono)}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {/* Cuenta solo las confirmadas: con "Reservas" a secas no coincidía con el historial de abajo, que incluye rechazadas y canceladas. */}
        <StatCard label="Reservas confirmadas" value={String(cliente.confirmadas)} />
        <StatCard label="Total confirmado" value={formatearColones(Number(cliente.monto_total))} />
        <StatCard label="Ausencias" value={tasa === null ? "—" : `${cliente.ausencias} (${tasa}%)`} />
        <StatCard label="Primera reserva" value={formatearDiaCorto(cliente.primera_fecha, hoy)} />
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-[17px] font-bold">Historial</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-card bg-card">
          {historial.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div>
                <p className="font-semibold">
                  {r.estado === "confirmada" && enRangoDeAgenda(r.fecha, hoy) ? (
                    <Link
                      href={rutaDeHora({ fecha: r.fecha, canchaId: r.cancha_id, horaInicio: r.hora_inicio })}
                      className="-my-2 inline-flex min-h-11 items-center text-terracota-700 underline-offset-4 hover:underline"
                    >
                      {formatearDiaCorto(r.fecha, hoy)} · {formatearRangoHoras(r.hora_inicio, r.hora_fin)}
                    </Link>
                  ) : (
                    `${formatearDiaCorto(r.fecha, hoy)} · ${formatearRangoHoras(r.hora_inicio, r.hora_fin)}`
                  )}
                </p>
                <p className="text-[14px] text-neutral-700">
                  {r.cancha} · {formatearColones(r.monto)}
                  {r.asistencia === "no_llego" && " · no llegó"}
                  {r.asistencia === "llego" && " · llegó"}
                </p>
              </div>
              <EstadoReservaBadge estado={r.estado} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
