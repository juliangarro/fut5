import { ViewTransition } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { BotonVolverAtras } from "@/components/shared/BotonVolverAtras";
import { CanchaIlustracion } from "@/components/CanchaIlustracion";
import { cn } from "@/lib/utils";

// Piezas para los loading.tsx. Lo que ya se sabe sin pedir datos (el título
// de la pantalla, el botón de volver) se dibuja de verdad; solo lo que
// depende de la base va como esqueleto, con la misma forma y el mismo lugar
// que el contenido real, para que al llegar no haya saltos.

/**
 * Envoltorio de toda pantalla de carga. Avisa a los lectores de pantalla y,
 * al llegar el contenido, el esqueleto se desvanece rápido (clase
 * `esqueleto-sale` en app/globals.css) mientras la página aparece.
 */
export function PantallaCarga({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <ViewTransition exit="esqueleto-sale" default="none">
      <div className={className} aria-busy="true">
        <span role="status" className="sr-only">
          Cargando…
        </span>
        {children}
      </div>
    </ViewTransition>
  );
}

/** El contenedor estándar de las pantallas de jugador y dueño. */
export const MARCO = "flex flex-col gap-5 px-5 pt-[52px] pb-6 lg:px-0 lg:pt-0";

/** Título de la pantalla, con botón de volver si la pantalla lo tiene. */
export function TituloCarga({
  titulo,
  volver,
  accion = false,
  className,
}: {
  /** Texto fijo; sin texto, va un esqueleto (el título sale de la base). */
  titulo?: string;
  /** `atras`: vuelve a la pantalla anterior (BotonVolverAtras), como la página real. */
  volver?: { href: string; etiqueta: string; atras?: boolean };
  /** Reserva el lugar de un botón a la derecha. */
  accion?: boolean;
  className?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {volver &&
          (volver.atras ? (
            <BotonVolverAtras href={volver.href} aria-label={volver.etiqueta} />
          ) : (
            <BotonVolver href={volver.href} aria-label={volver.etiqueta} />
          ))}
        {titulo ? (
          <h1 className={cn("text-2xl font-bold lg:text-[32px]", className)}>{titulo}</h1>
        ) : (
          <Skeleton className="h-8 w-48" />
        )}
      </div>
      {accion && <Skeleton className="h-9 w-32 shrink-0 rounded-full" />}
    </div>
  );
}

/** Lista en tarjeta (filas separadas por una línea), como Clientes o Reservas. */
export function ListaCarga({ filas = 4, conAvatar = false }: { filas?: number; conAvatar?: boolean }) {
  return (
    <div className="flex flex-col divide-y divide-border overflow-hidden rounded-card bg-card">
      {Array.from({ length: filas }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          {conAvatar && <Skeleton className="size-11 shrink-0 rounded-full" />}
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Subtítulo de sección más su lista. */
export function SeccionCarga({ titulo, filas = 3, conAvatar }: { titulo?: string; filas?: number; conAvatar?: boolean }) {
  return (
    <section className="flex flex-col gap-2">
      {titulo ? <h2 className="text-[17px] font-bold">{titulo}</h2> : <Skeleton className="h-5 w-40" />}
      <ListaCarga filas={filas} conAvatar={conAvatar} />
    </section>
  );
}

/** Fila de chips de filtro. */
export function ChipsCarga({ cantidad = 4 }: { cantidad?: number }) {
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: cantidad }).map((_, i) => (
        <Skeleton key={i} className="h-9 w-24 rounded-full" />
      ))}
    </div>
  );
}

/** Grilla de números (StatCard). */
export function NumerosCarga({ cantidad = 4 }: { cantidad?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {Array.from({ length: cantidad }).map((_, i) => (
        <Skeleton key={i} className="h-[92px] w-full rounded-card" />
      ))}
    </div>
  );
}

/** Cabecera centrada de una persona o un equipo: foto redonda y nombre. */
export function FichaCarga({ tamaño = "size-24" }: { tamaño?: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Skeleton className={cn(tamaño, "rounded-full")} />
      <Skeleton className="h-7 w-44" />
      <Skeleton className="h-4 w-28" />
    </div>
  );
}

/**
 * Lugar de la foto de una cancha: la misma ilustración verde que muestra la
 * cancha sin fotos, para que la pantalla no pase de verde a gris y a verde.
 */
export function FotoCarga({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("overflow-hidden bg-sage", className)}>
      <CanchaIlustracion className="size-full" />
    </div>
  );
}
