"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClienteDeEntrada } from "@/lib/supabase/server";
import { destinoSeguro } from "@/lib/destinoSeguro";
import { VERSION_LEGAL } from "@/lib/legal";
import type { RolUsuario } from "@/lib/types/database";

export type EstadoRegistro = { error: string } | { exitoRequiereConfirmacion: true } | undefined;

export async function registrar(_prevState: EstadoRegistro, formData: FormData): Promise<EstadoRegistro> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nombre = String(formData.get("nombre") ?? "").trim();
  const rol = String(formData.get("rol") ?? "futbolero") as RolUsuario;
  const acepta = formData.get("acepta_terminos") === "on";
  // Quien llega desde una invitación o un cobro grupal vuelve ahí al terminar.
  const destino = destinoSeguro(String(formData.get("next") ?? ""), rol);

  if (!email || !password || !nombre) {
    return { error: "Completá todos los campos." };
  }
  if (rol !== "futbolero" && rol !== "admin_cancha") {
    return { error: "Rol inválido." };
  }
  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres." };
  }
  // Ley 8968, art. 5: sin consentimiento informado no se recogen datos.
  if (!acepta) {
    return { error: "Para crear la cuenta tenés que aceptar los términos y el aviso de privacidad." };
  }

  const h = await headers();
  const origen = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;

  const supabase = await createClienteDeEntrada();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { nombre, rol, consentimiento_version: VERSION_LEGAL },
      emailRedirectTo: `${origen}/auth/callback?next=${encodeURIComponent(destino)}`,
    },
  });

  if (error) {
    if (error.code === "user_already_exists") {
      return { error: "Ya existe una cuenta con ese correo. Entrá o recuperá tu contraseña." };
    }
    return { error: error.message };
  }

  if (!data.session) {
    return { exitoRequiereConfirmacion: true };
  }

  redirect(destino);
}
