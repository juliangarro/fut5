import "server-only";
import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";

// Avisos de la app (odd/tasks/fase-1-2.md S11). Cada aviso:
//   1. se guarda en `notificaciones` (bandeja dentro de la app), siempre;
//   2. sale por push web a cada navegador suscripto, si hay llaves VAPID;
//   3. sale por correo, si hay RESEND_API_KEY y la persona no lo apagó.
// Un canal que falla no frena a los otros ni rompe la acción que disparó
// el aviso: quien llama lo usa dentro de `after()`.

export type Aviso = { tipo: string; titulo: string; cuerpo: string; url: string };

type Servicio = SupabaseClient<Database>;

export function pushConfigurado(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export async function notificar(supabase: Servicio, userId: string, aviso: Aviso): Promise<void> {
  await supabase.from("notificaciones").insert({ user_id: userId, canal: "in_app", estado_envio: "enviada", ...aviso });
  await Promise.allSettled([enviarPush(supabase, userId, aviso), enviarCorreo(supabase, userId, aviso)]);
}

async function enviarPush(supabase: Servicio, userId: string, aviso: Aviso) {
  if (!pushConfigurado()) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:soporte@dalecancha.app",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  const { data: subs } = await supabase.from("push_suscripciones").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  const payload = JSON.stringify({ titulo: aviso.titulo, cuerpo: aviso.cuerpo, url: aviso.url });

  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
    } catch (e) {
      // 404/410: el navegador dio de baja la suscripción. Se borra para no reintentar.
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await supabase.from("push_suscripciones").delete().eq("id", s.id);
    }
  }
}

async function enviarCorreo(supabase: Servicio, userId: string, aviso: Aviso) {
  const apiKey = process.env.RESEND_API_KEY;
  const remitente = process.env.CORREO_REMITENTE;
  const sitio = process.env.NEXT_PUBLIC_SITE_URL;
  if (!apiKey || !remitente || !sitio) return;

  const { data: u } = await supabase.from("usuarios").select("email, avisos_por_correo").eq("id", userId).single();
  if (!u?.email || !u.avisos_por_correo) return;

  const enlace = `${sitio}${aviso.url}`;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: remitente,
      to: u.email,
      subject: aviso.titulo,
      text: `${aviso.cuerpo}\n\n${enlace}\n\nPodés apagar estos correos desde tu perfil en Dale Cancha.`,
    }),
  });
}
