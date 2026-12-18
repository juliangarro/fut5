"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function sesion() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Tu sesión venció.");
  return { supabase, user };
}

function refrescar(jugadorId?: string) {
  revalidatePath("/futbolero/amigos");
  if (jugadorId) revalidatePath(`/futbolero/jugadores/${jugadorId}`);
}

export async function enviarSolicitud(receptorId: string) {
  const { supabase, user } = await sesion();
  const { error } = await supabase.from("amistades").insert({ solicitante_id: user.id, receptor_id: receptorId });
  if (error && error.code !== "23505") throw new Error("No se pudo enviar la solicitud.");
  refrescar(receptorId);
}

export async function aceptarSolicitud(amistadId: string) {
  const { supabase } = await sesion();
  const { error } = await supabase.from("amistades").update({ estado: "aceptada" }).eq("id", amistadId);
  if (error) throw new Error("No se pudo aceptar.");
  refrescar();
}

/** Rechazar una solicitud recibida, cancelar una enviada o dejar de ser amigos. */
export async function borrarAmistad(amistadId: string) {
  const { supabase } = await sesion();
  const { error } = await supabase.from("amistades").delete().eq("id", amistadId);
  if (error) throw new Error("No se pudo completar.");
  refrescar();
}
