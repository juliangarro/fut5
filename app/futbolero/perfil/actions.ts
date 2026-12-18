"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { validarPerfil } from "@/lib/perfil";

type Estado = { error: string } | { exito: true } | undefined;

// RLS `usuarios_update_propio` limita a la propia fila; el trigger
// `evitar_cambio_de_rol` impide tocar el rol. Solo se envían nombre/teléfono.
export async function actualizarPerfil(_prev: Estado, formData: FormData): Promise<Estado> {
  const validado = validarPerfil({
    nombre: String(formData.get("nombre") ?? ""),
    telefono: String(formData.get("telefono") ?? ""),
  });
  if ("error" in validado) return validado;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión expiró. Volvé a entrar." };

  const { error } = await supabase.from("usuarios").update(validado.perfil).eq("id", user.id);
  if (error) return { error: "No se pudieron guardar los cambios. Intentá de nuevo." };

  revalidatePath("/futbolero/perfil");
  return { exito: true };
}
