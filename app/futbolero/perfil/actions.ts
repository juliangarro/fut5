"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validarPerfil } from "@/lib/perfil";

export type EstadoPerfil = { error: string } | { exito: true } | undefined;

export async function actualizarPerfil(_prev: EstadoPerfil, formData: FormData): Promise<EstadoPerfil> {
  const resultado = validarPerfil(formData);
  if ("error" in resultado) return resultado;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión venció. Volvé a entrar." };

  const { error } = await supabase.from("usuarios").update(resultado.datos).eq("id", user.id);
  if (error) return { error: "No se pudo guardar el perfil." };

  revalidatePath("/futbolero/perfil");
  return { exito: true };
}
