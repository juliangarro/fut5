import { createClient } from "@/lib/supabase/server";
import { NavBar } from "@/components/NavBar";
import { BarraInferior } from "@/components/BarraInferior";
import { TransicionPantalla } from "@/components/shared/TransicionPantalla";
import { usuarioActual } from "@/lib/supabase/usuario";
import { VigiaSesion } from "@/components/shared/VigiaSesion";

const LINKS = [
  { href: "/futbolero/canchas", label: "Buscar" },
  { href: "/futbolero/reservas", label: "Mis reservas" },
  { href: "/futbolero/avisos", label: "Avisos" },
  { href: "/futbolero/perfil", label: "Perfil" },
];


export default async function FutboleroLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const user = await usuarioActual();

  let nombre = "";
  let avisosNuevos = 0;
  if (user) {
    const { data: perfil } = await supabase.from("usuarios").select("nombre").eq("id", user.id).single();
    nombre = perfil?.nombre ?? "";
    const { count } = await supabase
      .from("notificaciones")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("leida_at", null);
    avisosNuevos = count ?? 0;
  }

  const itemsBarra = [
    { href: "/futbolero/canchas", label: "Buscar", icono: "search" as const },
    { href: "/futbolero/reservas", label: "Mis reservas", icono: "calendar" as const },
    { href: "/futbolero/avisos", label: "Avisos", icono: "bell" as const, contador: avisosNuevos },
    { href: "/futbolero/perfil", label: "Perfil", icono: "user" as const },
  ];

  return (
    <div className="min-h-dvh bg-background">
      <VigiaSesion />
      <div className="hidden md:block">
        <NavBar links={LINKS} nombre={nombre} />
      </div>
      <main className="pb-[calc(84px+env(safe-area-inset-bottom))] md:mx-auto md:max-w-5xl md:pb-8">
        <TransicionPantalla por="ruta">{children}</TransicionPantalla>
      </main>
      <div className="md:hidden">
        <BarraInferior items={itemsBarra} ocultarEnSubrutas />
      </div>
    </div>
  );
}
