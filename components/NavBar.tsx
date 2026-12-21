"use client";

import Link from "@/components/shared/Enlace";
import { usePathname } from "next/navigation";
import { Marca } from "@/components/shared/Marca";
import { Avatar } from "@/components/shared/Avatar";
import { cn } from "@/lib/utils";
import { contar } from "@/lib/plural";
import { entradaActiva, rutaParaPestaña } from "@/lib/navegacion";
import { useContadorAvisos } from "@/components/shared/AvisosLeidos";
import { BotonCerrarSesion } from "@/components/shared/BotonCerrarSesion";

export function NavBar({
  links,
  nombre,
  alias = {},
}: {
  /** `contador`: avisos sin leer, como en la barra del teléfono. */
  links: { href: string; label: string; contador?: number }[];
  nombre: string;
  /** Rutas sin pestaña propia que marcan otra (ver ALIAS_FUTBOLERO). */
  alias?: Record<string, string>;
}) {
  const pathname = usePathname();
  // Antes solo se marcaba la ruta exacta: en el detalle de una reserva, una
  // cancha, Amigos o Mis equipos ninguna pestaña quedaba activa.
  const hrefs = links.map((l) => l.href);
  const pestañaActiva = entradaActiva(hrefs, rutaParaPestaña(pathname, alias), hrefs[0]);
  const esAvisos = (href: string) => href.endsWith("/avisos");
  const contadorAvisos = useContadorAvisos(links.find((l) => esAvisos(l.href))?.contador);

  return (
    <header className="flex items-center justify-between bg-card px-6 py-3.5" style={{ viewTransitionName: "barra-superior" }}>
      <Marca tamaño="sm" />
      <nav className="flex gap-1.5">
        {links.map((link) => {
          const activo = pestañaActiva === link.href;
          const contador = esAvisos(link.href) ? contadorAvisos : link.contador;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={activo ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-2 rounded-full px-4 text-[16px] font-medium",
                activo ? "bg-primary font-bold text-primary-foreground" : "text-neutral-800 hover:bg-accent"
              )}
            >
              {link.label}
              {typeof contador === "number" && contador > 0 && (
                <span
                  aria-label={contar(contador, "aviso nuevo", "avisos nuevos")}
                  className={cn(
                    "flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-[13px] font-bold",
                    activo ? "bg-background text-terracota-800" : "bg-primary text-primary-foreground"
                  )}
                >
                  {contador}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-3">
        <Avatar nombre={nombre} />
        <BotonCerrarSesion variante="menu" />
      </div>
    </header>
  );
}
