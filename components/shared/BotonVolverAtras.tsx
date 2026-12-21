"use client";

import Link from "@/components/shared/Enlace";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

// Para páginas a las que se llega desde varios lugares (el perfil de otro
// jugador se abre desde Amigos, un equipo o una reserva): vuelve a donde
// estaba la persona. Si entró directo por un enlace, usa `href`.
export function BotonVolverAtras({ href, "aria-label": ariaLabel }: { href: string; "aria-label": string }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      onClick={(e) => {
        if (window.history.length > 1) {
          e.preventDefault();
          router.back();
        }
      }}
      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-card"
    >
      <ChevronLeft className="size-5" />
    </Link>
  );
}
