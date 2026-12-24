"use client";

import { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";

// Respuesta inmediata al toque mientras la pantalla siguiente llega. Van
// dentro de un <Link>: useLinkStatus lee el estado de ese enlace.

/** Marca la pestaña tocada antes de que la pantalla cambie. */
export function ContenidoPestaña({
  activo,
  className,
  claseActiva,
  children,
}: {
  activo: boolean;
  className?: string;
  claseActiva: string;
  children: React.ReactNode;
}) {
  const { pending } = useLinkStatus();
  return <span className={cn(className, (activo || pending) && claseActiva)}>{children}</span>;
}
