"use client";

import { TriangleAlert } from "lucide-react";
import Link from "@/components/shared/Enlace";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * Lo que ve el usuario cuando una pantalla falla al cargar (app/error.tsx y los
 * de /futbolero y /admin). Va dentro del layout, así la barra de navegación
 * sigue ahí. "Probar de nuevo" llama a retry(), que vuelve a pedir la pantalla
 * al servidor; reset() solo redibujaba lo mismo y el botón no hacía nada.
 */
export function PantallaError({ retry, hrefInicio = "/" }: { retry: () => void; hrefInicio?: string }) {
  return (
    <div className="mx-auto flex min-h-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <TriangleAlert className="size-10 text-neutral-700" aria-hidden="true" />
      <div>
        <h1 className="text-[19px] font-bold text-foreground">No pudimos cargar esta pantalla</h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Puede ser la conexión. Probá de nuevo en un momento.
        </p>
      </div>
      <div className="mt-2 flex flex-col gap-3">
        <Button type="button" onClick={() => retry()}>
          Probar de nuevo
        </Button>
        <Link href={hrefInicio} className={buttonVariants({ variant: "outline" })}>
          Ir al inicio
        </Link>
      </div>
    </div>
  );
}
