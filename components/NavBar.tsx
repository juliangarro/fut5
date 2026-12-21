"use client";

import Link from "@/components/shared/Enlace";
import { usePathname } from "next/navigation";
import { Marca } from "@/components/shared/Marca";
import { Avatar } from "@/components/shared/Avatar";
import { cn } from "@/lib/utils";
import { BotonCerrarSesion } from "@/components/shared/BotonCerrarSesion";

export function NavBar({
  links,
  nombre,
}: {
  links: { href: string; label: string }[];
  nombre: string;
}) {
  const pathname = usePathname();

  return (
    <header className="flex items-center justify-between bg-card px-6 py-3.5" style={{ viewTransitionName: "barra-superior" }}>
      <Marca tamaño="sm" />
      <nav className="flex gap-1.5">
        {links.map((link) => {
          const activo = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={activo ? "page" : undefined}
              className={cn(
                "flex h-11 items-center rounded-full px-4 text-[16px] font-medium",
                activo ? "bg-primary font-bold text-primary-foreground" : "text-neutral-800 hover:bg-accent"
              )}
            >
              {link.label}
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
