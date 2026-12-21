import { iniciales } from "@/lib/formato";
import { cn } from "@/lib/utils";

export function Avatar({
  nombre,
  fotoUrl,
  className,
}: {
  nombre: string;
  fotoUrl?: string | null;
  className?: string;
}) {
  if (fotoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- avatar chico de Storage público; next/image exigiría configurar el dominio por entorno
      <img src={fotoUrl} alt="" className={cn("size-9 shrink-0 rounded-full object-cover", className)} />
    );
  }
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-sage-300 text-sm font-bold text-sage-900",
        className
      )}
      aria-hidden
    >
      {iniciales(nombre)}
    </span>
  );
}
