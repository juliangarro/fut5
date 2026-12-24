import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PerfilForm } from "@/components/futbolero/PerfilForm";
import { FotoPerfil } from "@/components/futbolero/FotoPerfil";
import Link from "@/components/shared/Enlace";
import { ChevronRight, Users, Shield } from "lucide-react";
import { contar } from "@/lib/plural";
import { usuarioActual } from "@/lib/supabase/usuario";
import { BotonCerrarSesion } from "@/components/shared/BotonCerrarSesion";

export const metadata = { title: "Perfil" };

export default async function PerfilPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const [{ data: perfil }, { count: solicitudes }] = await Promise.all([
    supabase
      .from("usuarios")
      .select("nombre, email, telefono, posicion, foto_path, visibilidad_perfil, avisos_por_correo")
      .eq("id", user.id)
      .single(),
    supabase.from("amistades").select("id", { count: "exact", head: true }).eq("receptor_id", user.id).eq("estado", "pendiente"),
  ]);

  const nombre = perfil?.nombre ?? "";
  const email = perfil?.email ?? "";
  const fotoUrl = perfil?.foto_path
    ? supabase.storage.from("avatares").getPublicUrl(perfil.foto_path).data.publicUrl
    : null;

  return (
    <div className="flex flex-col gap-6 px-5 pt-[52px] pb-6">
      <h1 className="text-2xl font-bold">Perfil</h1>

      <div className="flex flex-col items-center gap-3 py-2">
        <FotoPerfil userId={user.id} nombre={nombre} fotoUrlInicial={fotoUrl} />
        <p className="text-[15px] text-muted-foreground">{email}</p>
      </div>

      <ul className="flex flex-col overflow-hidden rounded-card bg-card">
        {[
          { href: "/futbolero/amigos", label: "Amigos", Icono: Users, nuevas: solicitudes ?? 0 },
          { href: "/futbolero/equipos", label: "Mis equipos", Icono: Shield, nuevas: 0 },
        ].map(({ href, label, Icono, nuevas }) => (
          <li key={href} className="border-b border-border last:border-0">
            <Link href={href} className="flex items-center gap-3 px-4 py-3.5 text-[16px] font-semibold hover:bg-accent">
              <Icono className="size-5 text-terracota-700" />
              <span className="flex-1">{label}</span>
              {nuevas > 0 && (
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-[13px] font-bold text-primary-foreground">
                  {contar(nuevas, "solicitud", "solicitudes")}
                </span>
              )}
              <ChevronRight className="size-4 text-neutral-600" />
            </Link>
          </li>
        ))}
      </ul>

      <PerfilForm
        inicial={{
          nombre,
          telefono: perfil?.telefono ?? null,
          posicion: perfil?.posicion ?? null,
          visibilidad_perfil: perfil?.visibilidad_perfil ?? "amigos",
          avisos_por_correo: perfil?.avisos_por_correo ?? true,
        }}
      />

      <BotonCerrarSesion />
    </div>
  );
}
