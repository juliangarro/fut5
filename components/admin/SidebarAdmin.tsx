"use client";

import Link from "@/components/shared/Enlace";
import { usePathname } from "next/navigation";
import { LayoutGrid, ClipboardCheck, Calendar, LandPlot, ChartColumn, Star, Store, CalendarDays, Bell, Users } from "lucide-react";
import { Marca } from "@/components/shared/Marca";
import { Avatar } from "@/components/shared/Avatar";
import { cn } from "@/lib/utils";
import { contar } from "@/lib/plural";
import { entradaActiva } from "@/lib/navegacion";
import { BotonCerrarSesion } from "@/components/shared/BotonCerrarSesion";

const ITEMS = [
  { href: "/admin", label: "Panel", icono: LayoutGrid },
  { href: "/admin/validaciones", label: "Validaciones", icono: ClipboardCheck },
  { href: "/admin/reservas", label: "Reservas", icono: CalendarDays },
  { href: "/admin/horarios", label: "Horarios", icono: Calendar },
  { href: "/admin/canchas", label: "Canchas", icono: LandPlot },
  { href: "/admin/insights", label: "Estadísticas", icono: ChartColumn },
  { href: "/admin/clientes", label: "Clientes", icono: Users },
  { href: "/admin/resenas", label: "Reseñas", icono: Star },
  { href: "/admin/perfil", label: "Mi negocio", icono: Store },
  { href: "/admin/avisos", label: "Avisos", icono: Bell },
];
const ITEMS_HREFS = ITEMS.map((i) => i.href);

export function SidebarAdmin({
  nombre,
  cantidadCanchas,
  pendientes,
}: {
  nombre: string;
  cantidadCanchas: number;
  pendientes: number;
}) {
  const pathname = usePathname();

  return (
    <aside
      // En pantallas bajas (laptop de 13", ~720 px útiles) "Cerrar sesión" quedaba
      // cortado abajo: la barra se desplaza sola y aprieta los espacios.
      className="sticky top-0 flex h-dvh w-[252px] shrink-0 flex-col gap-[26px] overflow-y-auto bg-card px-[18px] py-[26px] [@media(max-height:760px)]:gap-3 [@media(max-height:760px)]:py-4"
      style={{ viewTransitionName: "barra-lateral" }}
    >
      <Marca tamaño="sm" />

      <nav className="flex flex-col gap-1.5">
        {ITEMS.map((item) => {
          const activo = entradaActiva(ITEMS_HREFS, pathname, "/admin") === item.href;
          const Icono = item.icono;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={activo ? "page" : undefined}
              className={cn(
                "flex h-[46px] shrink-0 items-center justify-between gap-2.5 rounded-full px-4 text-[16px] [@media(max-height:760px)]:h-10",
                activo ? "bg-primary font-bold text-primary-foreground" : "text-foreground hover:bg-accent"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icono className="size-5" />
                {item.label}
              </span>
              {item.href === "/admin/validaciones" && pendientes > 0 && (
                <span
                  aria-label={contar(pendientes, "pendiente")}
                  className={cn(
                    "flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-[13px] font-bold",
                    activo ? "bg-background text-terracota-800" : "bg-primary text-primary-foreground"
                  )}
                >
                  {pendientes}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-2.5">
        <div className="flex items-center gap-2.5 rounded-full bg-background px-3.5 py-2.5">
          <Avatar nombre={nombre} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold">{nombre}</p>
            <p className="truncate text-[13px] text-muted-foreground">
              Dueño · {cantidadCanchas} {cantidadCanchas === 1 ? "cancha" : "canchas"}
            </p>
          </div>
        </div>
        <BotonCerrarSesion variante="menu" className="w-full justify-start" />
      </div>
    </aside>
  );
}
