import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { leerAvisos } from "@/lib/avisos";
import { BandejaAvisos } from "@/components/shared/BandejaAvisos";
import { ActivarAvisos } from "@/components/shared/ActivarAvisos";
import { usuarioActual } from "@/lib/supabase/usuario";
import { AvisosLeidos } from "@/components/shared/AvisosLeidos";

export const metadata = { title: "Avisos" };

export default async function AvisosPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");
  const avisos = await leerAvisos(supabase, user.id);

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6">
      <h1 className="text-2xl font-bold">Avisos</h1>
      <ActivarAvisos />
      <BandejaAvisos avisos={avisos} />
      <AvisosLeidos />
    </div>
  );
}
