"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { tipoDeTransicion } from "@/lib/transiciones";

/**
 * Hoja inferior sobre components/ui/dialog.tsx (Base UI Dialog), así hereda
 * el manejo de foco, Esc y el overlay. `hrefCerrar` es un string (no un
 * callback) porque estas hojas viven en Server Components que solo pueden
 * pasar props serializables: al cerrar, hace router.push(hrefCerrar).
 */
export function HojaInferior({
  titulo,
  abierta,
  hrefCerrar,
  onCerrar,
  children,
  className,
}: {
  titulo: string;
  abierta: boolean;
  hrefCerrar?: string;
  /** Para hojas abiertas desde un Client Component, sin cambiar de ruta. */
  onCerrar?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const tituloRef = useRef<HTMLHeadingElement>(null);
  // Mientras se desliza para cerrar sigue mostrando lo último, no queda vacía.
  const [ultimo, setUltimo] = useState({ titulo, children });
  if (abierta && (ultimo.titulo !== titulo || ultimo.children !== children)) setUltimo({ titulo, children });
  const visible = abierta ? { titulo, children } : ultimo;

  return (
    <DialogPrimitive.Root
      open={abierta}
      onOpenChange={(open) => {
        if (!open && onCerrar) onCerrar();
        else if (!open && hrefCerrar) {
          const tipo = tipoDeTransicion(pathname, hrefCerrar);
          router.push(hrefCerrar, { transitionTypes: tipo ? [tipo] : undefined });
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className="fixed inset-0 isolate z-50 bg-neutral-900/42 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"
        />
        <DialogPrimitive.Popup
          initialFocus={tituloRef}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90dvh] w-full flex-col gap-4 overflow-y-auto rounded-t-sheet bg-popover px-[22px] pt-3.5 pb-[max(30px,env(safe-area-inset-bottom))] text-popover-foreground shadow-lg outline-none duration-150 motion-reduce:animate-none data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom md:max-w-md",
            className
          )}
        >
          <span aria-hidden className="mx-auto h-[5px] w-11 shrink-0 rounded-full bg-border" />
          <div className="flex items-start justify-between gap-3">
            <DialogPrimitive.Title
              ref={tituloRef}
              tabIndex={-1}
              className="text-xl font-bold leading-tight outline-none"
            >
              {visible.titulo}
            </DialogPrimitive.Title>
            {/* Sin este botón, en escritorio no había forma visible de salir de la hoja. */}
            <DialogPrimitive.Close
              aria-label="Cerrar"
              className="-mt-1 -mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-neutral-700 hover:bg-muted focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X className="size-5" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          {visible.children}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
