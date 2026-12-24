"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { esUuid, validarEquipo } from "@/lib/equipos";

async function sesion() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export async function crearEquipo(_prev: { error: string } | undefined, formData: FormData) {
  const datos = validarEquipo(formData);
  if ("error" in datos) return datos;
  const { supabase, user } = await sesion();
  const { data, error } = await supabase.from("equipos").insert({ ...datos, capitan_id: user.id }).select("id").single();
  if (error || !data) return { error: "No se pudo crear el equipo." };
  // Quien vino desde una reserva vuelve a ella para asociar el equipo nuevo.
  const reserva = formData.get("reserva");
  redirect(esUuid(reserva) ? `/futbolero/reservas/${reserva}` : `/futbolero/equipos/${data.id}`);
}

export async function editarEquipo(equipoId: string, _prev: { error: string } | { exito: true } | undefined, formData: FormData) {
  const datos = validarEquipo(formData);
  if ("error" in datos) return datos;
  const { supabase } = await sesion();
  const { error } = await supabase.from("equipos").update(datos).eq("id", equipoId);
  if (error) return { error: "No se pudo guardar." };
  revalidatePath(`/futbolero/equipos/${equipoId}`);
  return { exito: true as const };
}

export async function guardarImagenEquipo(equipoId: string, path: string) {
  const { supabase } = await sesion();
  const { error } = await supabase.from("equipos").update({ imagen_path: path }).eq("id", equipoId);
  if (error) throw new Error("No se pudo guardar la imagen.");
  revalidatePath(`/futbolero/equipos/${equipoId}`);
}

export async function quitarMiembro(equipoId: string, userId: string) {
  const { supabase, user } = await sesion();
  const { error } = await supabase.from("equipo_miembros").delete().eq("equipo_id", equipoId).eq("user_id", userId);
  if (error) throw new Error("No se pudo quitar.");
  if (userId === user.id) redirect("/futbolero/equipos");
  revalidatePath(`/futbolero/equipos/${equipoId}`);
}

export async function renovarEnlace(equipoId: string) {
  const { supabase } = await sesion();
  const { error } = await supabase.rpc("renovar_invitacion", { p_equipo_id: equipoId });
  if (error) throw new Error("No se pudo renovar el enlace.");
  revalidatePath(`/futbolero/equipos/${equipoId}`);
}

export async function unirse(token: string) {
  const { supabase } = await sesion();
  const { data, error } = await supabase.rpc("unirse_a_equipo", { p_token: token });
  if (error || !data) throw new Error("El enlace no es válido.");
  redirect(`/futbolero/equipos/${data}`);
}

export async function responderAsistencia(partidoId: string, va: boolean, rutas: string[]) {
  const { supabase, user } = await sesion();
  const { error } = await supabase.from("partido_asistencia").upsert({ partido_id: partidoId, user_id: user.id, va });
  if (error) throw new Error("No se pudo guardar tu respuesta.");
  rutas.forEach((r) => revalidatePath(r));
}

export async function crearPartido(reservaId: string, _prev: { error: string } | undefined, formData: FormData) {
  const equipoId = String(formData.get("equipo_id") ?? "");
  const cupo = Number(formData.get("cupo") ?? 10);
  if (!equipoId) return { error: "Elegí el equipo." };
  if (!Number.isInteger(cupo) || cupo < 2 || cupo > 30) return { error: "El cupo va de 2 a 30 jugadores." };
  const { supabase, user } = await sesion();
  const { error } = await supabase.from("partidos").insert({ reserva_id: reservaId, equipo_id: equipoId, creado_por: user.id, cupo });
  if (error) return { error: error.code === "23505" ? "Esta reserva ya tiene un equipo." : "No se pudo asociar el equipo." };
  revalidatePath(`/futbolero/reservas/${reservaId}`);
  revalidatePath(`/futbolero/equipos/${equipoId}`);
  return undefined;
}
