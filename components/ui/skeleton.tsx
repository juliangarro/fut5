import { cn } from "cn"

// Tono translúcido: se ve igual sobre el fondo crema que sobre una tarjeta
// arena (bg-muted casi no se distinguía del fondo y la carga parecía un
// destello en blanco).
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-card bg-foreground/[0.08]", className)}
      {...props}
    />
  )
}

export { Skeleton }
