import { createClient } from "@/lib/supabase/server";
import { idsDeFutboleros } from "@/lib/clienteReserva";
import { vencerReservasAlVuelo } from "@/lib/vencerAlVuelo";
import { hoyCR } from "@/lib/fecha";
import { obtenerUrlComprobanteFirmada } from "@/lib/obtenerUrlComprobanteFirmada";
import { ColaValidacion, type ItemCola } from "@/components/ColaValidacion";
import { ColaAportes, type ItemAporte } from "@/components/ColaAportes";
import { usuarioActual } from "@/lib/supabase/usuario";

// Cola global: agrega pendiente_validacion de TODAS las canchas del admin
// (doc plan-ui-ux-canchas-fut5-cr.md 6.2) — es la pantalla de mayor
// frecuencia de uso, por eso no está recortada por cancha individual.
export default async function ValidacionesPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) return null;

  // Las consultas van en paralelo donde no dependen una de otra: cada ida y
  // vuelta a la base suma latencia de red, y en serie eran ~10 seguidas.
  // vencerReservasAlVuelo corre a la par de canchas→slots, porque solo cambia
  // el estado de reservas, que se lee después.
  const [, { canchas, slots }] = await Promise.all([
    vencerReservasAlVuelo(supabase),
    (async () => {
      const { data: canchas } = await supabase
        .from("canchas")
        .select("id, nombre")
        .eq("admin_id", user.id);
      const canchaIds = (canchas ?? []).map((c) => c.id);
      const { data: slots } = canchaIds.length
        ? await supabase
            .from("slots")
            .select("id, fecha, hora_inicio, hora_fin, cancha_id")
            .in("cancha_id", canchaIds)
        : { data: [] };
      return { canchas: canchas ?? [], slots: slots ?? [] };
    })(),
  ]);
  const canchaPorId = new Map(canchas.map((c) => [c.id, c]));
  const slotPorId = new Map(slots.map((s) => [s.id, s]));
  const slotIds = slots.map((s) => s.id);

  const cargarCola = async (): Promise<ItemCola[]> => {
    const { data: reservas } = slotIds.length
      ? await supabase
          .from("reservas")
          .select("id, futbolero_id, slot_id, monto, comprobante_url, expira_at")
          .eq("estado", "pendiente_validacion")
          .in("slot_id", slotIds)
          .order("comprobante_subido_at", { ascending: true })
      : { data: [] };

    const futboleroIds = idsDeFutboleros(reservas ?? []);
    const [{ data: futboleros }, urls] = await Promise.all([
      futboleroIds.length
        ? supabase.from("usuarios").select("id, nombre, telefono").in("id", futboleroIds)
        : Promise.resolve({ data: [] as { id: string; nombre: string; telefono: string | null }[] }),
      Promise.all(
        (reservas ?? []).map((reserva) =>
          reserva.comprobante_url
            ? obtenerUrlComprobanteFirmada(supabase, reserva.comprobante_url, reserva.id)
            : Promise.resolve(null)
        )
      ),
    ]);
    const futboleroPorId = new Map((futboleros ?? []).map((f) => [f.id, f]));

    return (reservas ?? []).map((reserva, i) => {
      const slot = slotPorId.get(reserva.slot_id)!;
      const cancha = canchaPorId.get(slot.cancha_id);
      const futbolero = futboleroPorId.get(reserva.futbolero_id ?? "");
      return {
        reservaId: reserva.id,
        canchaId: slot.cancha_id,
        canchaNombre: cancha?.nombre ?? "Cancha",
        futboleroNombre: futbolero?.nombre ?? "Futbolero",
        futboleroTelefono: futbolero?.telefono ?? null,
        fecha: slot.fecha,
        horaInicio: slot.hora_inicio,
        horaFin: slot.hora_fin,
        monto: reserva.monto,
        comprobanteUrlFirmada: urls[i],
        expiraAt: reserva.expira_at,
      };
    });
  };

  const cargarAportes = async (): Promise<ItemAporte[]> => {
    const { data: reservasGrupales } = slotIds.length
      ? await supabase
          .from("reservas")
          .select("id, futbolero_id, slot_id")
          .eq("modo_cobro", "grupal")
          .eq("estado", "creada")
          .in("slot_id", slotIds)
      : { data: [] };
    const reservaGrupalPorId = new Map((reservasGrupales ?? []).map((r) => [r.id, r]));
    const reservaGrupalIds = (reservasGrupales ?? []).map((r) => r.id);
    const organizadorIds = idsDeFutboleros(reservasGrupales ?? []);

    const [{ data: organizadores }, aportes] = await Promise.all([
      organizadorIds.length
        ? supabase.from("usuarios").select("id, nombre").in("id", organizadorIds)
        : Promise.resolve({ data: [] as { id: string; nombre: string }[] }),
      (async () => {
        const { data: aportesPendientes } = reservaGrupalIds.length
          ? await supabase
              .from("aportes")
              .select("id, reserva_id, nombre, monto, comprobante_url")
              .eq("estado", "comprobante_subido")
              .in("reserva_id", reservaGrupalIds)
              .order("comprobante_subido_at", { ascending: true })
          : { data: [] };
        return Promise.all(
          (aportesPendientes ?? []).map(async (aporte) => ({
            aporte,
            url: aporte.comprobante_url
              ? await obtenerUrlComprobanteFirmada(supabase, aporte.comprobante_url, aporte.reserva_id)
              : null,
          }))
        );
      })(),
    ]);
    const organizadorPorId = new Map((organizadores ?? []).map((o) => [o.id, o]));

    return aportes.map(({ aporte, url }) => {
      const reservaGrupal = reservaGrupalPorId.get(aporte.reserva_id)!;
      const slot = slotPorId.get(reservaGrupal.slot_id)!;
      const cancha = canchaPorId.get(slot.cancha_id);
      const organizador = organizadorPorId.get(reservaGrupal.futbolero_id ?? "");
      return {
        aporteId: aporte.id,
        nombre: aporte.nombre,
        monto: aporte.monto,
        comprobanteUrlFirmada: url,
        canchaNombre: cancha?.nombre ?? "Cancha",
        organizadorNombre: organizador?.nombre ?? "Futbolero",
        fecha: slot.fecha,
        horaInicio: slot.hora_inicio,
        horaFin: slot.hora_fin,
      };
    });
  };

  const [items, itemsAportes] = await Promise.all([cargarCola(), cargarAportes()]);

  return (
    <>
      <ColaValidacion items={items} hoy={hoyCR()} />
      <ColaAportes items={itemsAportes} hoy={hoyCR()} />
    </>
  );
}
