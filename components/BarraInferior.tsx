"use client";

import Link from "@/components/shared/Enlace";
import { usePathname } from "next/navigation";
import { Search, Calendar, User, LayoutGrid, ClipboardCheck, Ellipsis, Bell } from "lucide-react";
import { contar } from "@/lib/plural";
import { entradaActiva } from "@/lib/navegacion";
import { ContenidoPestaña } from "@/components/shared/EstadoEnlace";
import { useContadorAvisos } from "@/components/shared/AvisosLeidos";

const ICONOS = {
  search: Search,
  calendar: Calendar,
  user: User,
  layoutGrid: LayoutGrid,
  clipboardCheck: ClipboardCheck,
  ellipsis: Ellipsis,
  bell: Bell,
} as const;

export type ItemBarraInferior = {
  href: string;
  label: string;
  icono: keyof typeof ICONOS;
  contador?: number;
};

export function BarraInferior({
  items,
  ocultarEnSubrutas = false,
}: {
  items: ItemBarraInferior[];
  /** Futbolero: la barra solo aparece en las rutas de primer nivel (Buscar,
   * Mis reservas, Perfil). En detalle/reservar/comprobante/estado no
   * aparece — son pantallas "empujadas", como en el diseño. */
  ocultarEnSubrutas?: boolean;
}) {
  const pathname = usePathname();
  const esAvisos = (href: string) => href.endsWith("/avisos");
  const contadorAvisos = useContadorAvisos(items.find((i) => esAvisos(i.href))?.contador);

  if (ocultarEnSubrutas && !items.some((item) => item.href === pathname)) {
    return null;
  }

  return (
    <nav
      aria-label="Navegación principal"
      style={{ viewTransitionName: "barra-inferior" }}
      className="fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-border bg-card pt-2.5 pb-[max(26px,env(safe-area-inset-bottom))]"
    >
      {items.map((item) => {
        const hrefs = items.map((i) => i.href);
        const raiz = hrefs[0];
        const mas = hrefs.find((h) => h.endsWith("/mas"));
        const activo = entradaActiva(hrefs, pathname, raiz, mas) === item.href;
        const Icono = ICONOS[item.icono];
        const contador = esAvisos(item.href) ? contadorAvisos : item.contador;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={activo ? "page" : undefined}
            className="relative flex min-h-12 flex-1 flex-col items-center justify-center"
          >
            <ContenidoPestaña
              activo={activo}
              className="flex flex-col items-center gap-1 text-neutral-700 motion-safe:transition-transform motion-safe:duration-100 motion-safe:active:scale-95"
              claseActiva="text-terracota-700 font-bold"
            >
              <span className="relative">
                <Icono className="size-6" />
                {typeof contador === "number" && contador > 0 && (
                  <span
                    aria-label={contar(contador, "pendiente")}
                    className="absolute -top-1.5 -right-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground"
                  >
                    {contador}
                  </span>
                )}
              </span>
              <span className="text-xs">{item.label}</span>
            </ContenidoPestaña>
          </Link>
        );
      })}
    </nav>
  );
}
