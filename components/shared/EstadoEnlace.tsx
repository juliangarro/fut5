"use client";

import { useLinkStatus } from "next/link";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

// Respuesta inmediata al toque mientras la pantalla siguiente llega. Van
// dentro de un <Link>: useLinkStatus lee el estado de ese enlace. El
// indicador aparece recién a los 120 ms (clase `pendiente`, globals.css)
// para no parpadear cuando la pantalla ya estaba precargada.

/** Spinner al lado del texto de un botón que navega (p. ej. "Continuar"). */
export function CargandoEnlace({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <>
      {children}
      {pending && <LoaderCircle aria-hidden="true" className="pendiente size-4 animate-spin" />}
    </>
  );
}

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
