import Link from "@/components/shared/Enlace";
import { Bell, ChartColumn, ChevronRight, LandPlot, Star, Store, Users } from "lucide-react";
import { BotonCerrarSesion } from "@/components/shared/BotonCerrarSesion";

const GRUPOS = [
  [
    // En escritorio, Canchas ya está en el menú de la izquierda.
    { href: "/admin/canchas", label: "Canchas y horario semanal", icono: LandPlot, soloTelefono: true },
    { href: "/admin/insights", label: "Cómo va el negocio", icono: ChartColumn },
    { href: "/admin/clientes", label: "Clientes", icono: Users },
  ],
  [
    { href: "/admin/resenas", label: "Reseñas", icono: Star },
    { href: "/admin/perfil", label: "Mi negocio", icono: Store },
    { href: "/admin/avisos", label: "Avisos", icono: Bell },
  ],
];

export const metadata = { title: "Más" };

export default function MasAdminPage() {
  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-6 lg:max-w-lg lg:px-0 lg:pt-0">
      <h1 className="text-2xl font-bold lg:text-[32px]">Más</h1>
      {GRUPOS.map((links) => (
        <ul key={links[0].href} className="flex flex-col divide-y divide-border overflow-hidden rounded-panel bg-card">
          {links.map((link) => {
            const Icono = link.icono;
            return (
              <li key={link.href} className={"soloTelefono" in link ? "lg:hidden" : undefined}>
                <Link href={link.href} className="flex min-h-[60px] items-center gap-3 px-[18px] text-[17px] font-medium hover:bg-accent">
                  <Icono className="size-6 shrink-0 text-neutral-800" aria-hidden="true" />
                  <span className="flex-1">{link.label}</span>
                  <ChevronRight className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
      <div className="lg:hidden">
        <BotonCerrarSesion />
      </div>
    </div>
  );
}
