"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validarReservaManual } from "@/lib/admin/reservaManual";

export async function crearReservaManual(_prev: { error: string } | undefined, formData: FormData) {
  const r = validarReservaManual(formData);
  if ("error" in r) return r;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // La policy reservas_insert_admin_manual (migración 18) valida que el
  // horario sea de una cancha de este dueño, y el trigger rechaza un
  // horario que ya no esté libre.
  const { error } = await supabase.from("reservas").insert({
    slot_id: r.datos.slotId,
    monto: r.datos.monto,
    origen: "manual",
    estado: "confirmada",
    cliente_nombre: r.datos.clienteNombre,
    cliente_telefono: r.datos.clienteTelefono,
  });

  if (error) {
    if (error.code === "23514" || error.code === "23505") return { error: "Ese horario ya no está libre. Elegí otro." };
    return { error: "No se pudo guardar la reserva." };
  }

  revalidatePath("/admin/reservas");
  revalidatePath("/admin");
  redirect("/admin/reservas?creada=1");
}

export async function cancelarReservaManual(reservaId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("reservas")
    .update({ estado: "cancelada" })
    .eq("id", reservaId)
    .eq("origen", "manual");
  if (error) throw new Error("No se pudo cancelar la reserva.");
  revalidatePath("/admin/reservas");
}
