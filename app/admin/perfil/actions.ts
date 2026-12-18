"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validarNegocio } from "@/lib/admin/perfilNegocio";

export type EstadoNegocio = { error: string } | { exito: true } | undefined;

export async function guardarNegocio(_prev: EstadoNegocio, formData: FormData): Promise<EstadoNegocio> {
  const r = validarNegocio(formData);
  if ("error" in r) return r;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión venció. Volvé a entrar." };

  const { error } = await supabase.from("perfiles_negocio").upsert({ admin_id: user.id, ...r.datos });
  if (error) return { error: "No se pudo guardar el perfil del negocio." };

  revalidatePath("/admin/perfil");
  return { exito: true };
}
