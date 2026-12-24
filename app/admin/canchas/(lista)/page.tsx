import Link from "@/components/shared/Enlace";
import { formatearPuntaje } from "@/lib/formato";
import { redirect } from "next/navigation";
import { ChevronRight, ImageOff, LandPlot } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { usuarioActual } from "@/lib/supabase/usuario";

export const metadata = { title: "Canchas" };

export default async function CanchasAdminPage() {
  const supabase = await createClient();
  const user = await usuarioActual();
  if (!user) redirect("/login");

  const { data: canchas } = await supabase
    .from("canchas")
    .select("id, nombre, rating_promedio, fotos")
    .eq("admin_id", user.id)
    .order("created_at", { ascending: true });

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* En el teléfono se llega desde Más; en escritorio Canchas está en el menú. */}
          <BotonVolver href="/admin/mas" aria-label="Volver a Más" className="lg:hidden" />
          <h1 className="text-2xl font-bold lg:text-[32px]">Canchas</h1>
        </div>
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/admin/canchas/nueva" />}>
          Nueva cancha
        </Button>
      </div>

      {(canchas ?? []).length === 0 ? (
        <EmptyState
          icono={LandPlot}
          titulo="Todavía no registraste ninguna cancha"
          descripcion="Creá tu primera cancha para empezar a recibir reservas."
          accion={{ texto: "Crear cancha", href: "/admin/canchas/nueva" }}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {(canchas ?? []).map((cancha) => {
            const primeraFoto = cancha.fotos?.[0];
            const fotoUrl = primeraFoto
              ? supabase.storage.from("fotos-cancha").getPublicUrl(primeraFoto).data.publicUrl
              : null;
            return (
              <li key={cancha.id}>
                <Link href={`/admin/canchas/${cancha.id}`} className="flex min-h-[76px] items-center gap-3 rounded-fila bg-card px-4 py-3 hover:bg-accent">
                  <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-thumb bg-muted">
                    {fotoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={fotoUrl} alt="" className="size-full object-cover washed" />
                    ) : (
                      <ImageOff className="size-5 text-muted-foreground" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-bold break-words">{cancha.nombre}</span>
                    <span className="block text-[15px] text-muted-foreground">
                      {cancha.rating_promedio > 0 ? `★ ${formatearPuntaje(cancha.rating_promedio)}` : "Sin reseñas"}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
