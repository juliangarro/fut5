import { createClient } from "@/lib/supabase/server";
import { NavBar } from "@/components/NavBar";
import { BarraInferior } from "@/components/BarraInferior";
import { TransicionPantalla } from "@/components/shared/TransicionPantalla";
import { usuarioActual } from "@/lib/supabase/usuario";
import { VigiaSesion } from "@/components/shared/VigiaSesion";
import { contar } from "@/lib/plural";
import { ALIAS_FUTBOLERO } from "@/lib/navegacion";

export default async function FutboleroLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const user = await usuarioActual();

  let nombre = "";
  let avisosNuevos = 0;
  let solicitudes = 0;
  if (user) {
    const [{ data: perfil }, { count }, { count: pendientes }] = await Promise.all([
      supabase.from("usuarios").select("nombre").eq("id", user.id).single(),
      supabase.from("notificaciones").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("leida_at", null),
      supabase.from("amistades").select("id", { count: "exact", head: true }).eq("receptor_id", user.id).eq("estado", "pendiente"),
    ]);
    nombre = perfil?.nombre ?? "";
    avisosNuevos = count ?? 0;
    solicitudes = pendientes ?? 0;
  }

  const itemsBarra = [
    { href: "/futbolero/canchas", label: "Buscar", icono: "search" as const },
    { href: "/futbolero/reservas", label: "Mis reservas", icono: "calendar" as const },
    { href: "/futbolero/avisos", label: "Avisos", icono: "bell" as const, contador: avisosNuevos, leyenda: contar(avisosNuevos, "aviso nuevo", "avisos nuevos") },
    { href: "/futbolero/perfil", label: "Perfil", icono: "user" as const, contador: solicitudes, leyenda: contar(solicitudes, "solicitud de amistad", "solicitudes de amistad") },
  ];

  return (
    <div className="min-h-dvh bg-background">
      <VigiaSesion />
      <div className="hidden md:block">
        <NavBar
          links={itemsBarra.map(({ href, label, contador, leyenda }) => ({ href, label, contador, leyenda }))}
          nombre={nombre}
          alias={ALIAS_FUTBOLERO}
        />
      </div>
      <main className="pb-[calc(84px+env(safe-area-inset-bottom))] md:mx-auto md:max-w-5xl md:pb-8">
        <TransicionPantalla por="ruta">{children}</TransicionPantalla>
      </main>
      <div className="md:hidden">
        <BarraInferior items={itemsBarra} raiz="/futbolero" alias={ALIAS_FUTBOLERO} />
      </div>
    </div>
  );
}
