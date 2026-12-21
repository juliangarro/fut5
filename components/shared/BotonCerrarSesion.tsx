"use client";

import { useState } from "react";
import { LoaderCircle, LogOut } from "lucide-react";
import { toast } from "sonner";
import { cerrarSesion, logout } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { avisarSesionCerrada } from "@/components/shared/VigiaSesion";
import { cn } from "@/lib/utils";

/**
 * "Cerrar sesión", igual en todas partes (Perfil, Más, barra de arriba y
 * barra lateral):
 * - responde al toque: el botón pasa a "Cerrando sesión…" con un indicador,
 * - termina en /login con una carga completa que reemplaza la entrada del
 *   historial, así Atrás no vuelve a mostrar una pantalla privada guardada,
 * - avisa a las otras pestañas abiertas para que también salgan,
 * - sin JavaScript, el formulario sigue funcionando con la acción `logout`.
 */
export function BotonCerrarSesion({
  variante = "boton",
  className,
}: {
  variante?: "boton" | "menu";
  className?: string;
}) {
  const [cerrando, setCerrando] = useState(false);

  async function alEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (cerrando) return;
    setCerrando(true);
    try {
      await cerrarSesion();
    } catch {
      setCerrando(false);
      toast.error("No pudimos cerrar la sesión. Revisá tu conexión y probá de nuevo.");
      return;
    }
    avisarSesionCerrada();
    window.location.replace("/login?sesion=cerrada");
  }

  const Icono = cerrando ? LoaderCircle : LogOut;
  return (
    <form action={logout} onSubmit={alEnviar} className={variante === "boton" ? "w-full" : undefined}>
      <Button
        type="submit"
        variant={variante === "boton" ? "outline" : "ghost"}
        size={variante === "boton" ? "lg" : "sm"}
        disabled={cerrando}
        aria-busy={cerrando}
        className={cn(
          variante === "boton" ? "w-full" : "text-muted-foreground",
          "disabled:opacity-100",
          className
        )}
      >
        <Icono className={cn("size-4", cerrando && "motion-safe:animate-spin")} aria-hidden="true" />
        <span aria-live="polite">{cerrando ? "Cerrando sesión…" : "Cerrar sesión"}</span>
      </Button>
    </form>
  );
}
