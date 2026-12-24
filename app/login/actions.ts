"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, createClienteDeEntrada } from "@/lib/supabase/server";
import { destinoSeguro } from "@/lib/destinoSeguro";

// Login con correo y contraseña (odd/tasks/fase-1-2.md S1). Reemplaza el
// flujo temporal `entrar`, que dejaba entrar a cualquier cuenta sabiendo
// solo el correo (ver DECISIONS.md, 2026-09-15).

// Devuelve el correo junto al error: React 19 limpia el formulario al
// terminar la acción y así el campo vuelve con lo que la persona escribió.
export async function login(_prevState: { error: string; email?: string } | undefined, formData: FormData) {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");

  if (!email || !password) {
    return { error: "Correo y contraseña son requeridos.", email };
  }

  const entrada = await createClienteDeEntrada();
  const { data, error } = await entrada.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Todavía no confirmaste tu correo. Revisá tu bandeja de entrada.", email };
    }
    return { error: "Correo o contraseña incorrectos.", email };
  }

  // El perfil se lee con el cliente normal, bajo RLS.
  const supabase = await createClient();
  const { data: perfil } = await supabase.from("usuarios").select("rol").eq("id", data.user.id).single();

  redirect(destinoSeguro(next, perfil?.rol));
}

export async function recuperarPassword(
  _prevState: { error: string } | { enviado: true } | undefined,
  formData: FormData
) {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!email || !email.includes("@")) {
    return { error: "Ingresá un correo válido." };
  }

  const h = await headers();
  const origen = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;

  const supabase = await createClienteDeEntrada();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origen}/auth/callback?next=${encodeURIComponent("/auth/set-password?modo=recuperar")}`,
  });

  // Misma respuesta exista o no la cuenta: no revelar qué correos están registrados.
  return { enviado: true as const };
}

/** Sin JavaScript: el formulario de "Cerrar sesión" cae acá y redirige. */
export async function logout() {
  await cerrarSesionEnServidor();
  redirect("/login?sesion=cerrada");
}

/**
 * Con JavaScript: BotonCerrarSesion llama a esta acción y después navega con
 * una carga completa, que vacía la memoria de pantallas privadas del
 * navegador. Si Auth no responde, igual se borran las cookies de este
 * dispositivo: la persona pidió salir y tiene que quedar afuera.
 */
export async function cerrarSesion(): Promise<{ ok: true }> {
  await cerrarSesionEnServidor();
  return { ok: true };
}

// Alcance "local": cierra solo la sesión de este navegador. El valor por
// defecto de Supabase ("global") cerraba la cuenta en todos los dispositivos
// (QA, 2026-12-21). Las otras pestañas de este mismo navegador se enteran por
// VigiaSesion. Con "local", supabase-js borra las cookies de acá aunque Auth
// no responda (auth-js, GoTrueClient._signOut), así que no hace falta un
// segundo intento.
async function cerrarSesionEnServidor() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
}
