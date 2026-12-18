import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { PerfilForm } from "@/components/futbolero/PerfilForm";
import { FotoPerfil } from "@/components/futbolero/FotoPerfil";

export default async function PerfilPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase
    .from("usuarios")
    .select("nombre, email, telefono, posicion, foto_path, visibilidad_perfil, avisos_por_correo")
    .eq("id", user.id)
    .single();

  const nombre = perfil?.nombre ?? "";
  const email = perfil?.email ?? user.email ?? "";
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

      <PerfilForm
        inicial={{
          nombre,
          telefono: perfil?.telefono ?? null,
          posicion: perfil?.posicion ?? null,
          visibilidad_perfil: perfil?.visibilidad_perfil ?? "amigos",
          avisos_por_correo: perfil?.avisos_por_correo ?? true,
        }}
      />

      <form action={logout}>
        <Button type="submit" variant="outline" size="lg" className="w-full">
          Salir
        </Button>
      </form>
    </div>
  );
}
