"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { tipoDeTransicion } from "@/lib/transiciones";

/**
 * `next/link` con la dirección de la transición ya puesta: entrar a algo
 * desliza hacia adelante, volver desliza hacia atrás y cambiar de pestaña
 * funde (lib/transiciones.ts). Se importa como `Link` en toda la app; ESLint
 * no deja importar `next/link` directo, así ningún enlace queda sin animar.
 * Un `transitionTypes` explícito gana sobre el calculado.
 */
export default function Link({ transitionTypes, ...props }: ComponentProps<typeof NextLink>) {
  const pathname = usePathname();
  const destino = typeof props.href === "string" ? props.href : (props.href.pathname ?? pathname);
  const tipo = tipoDeTransicion(pathname, destino);
  return <NextLink {...props} transitionTypes={transitionTypes ?? (tipo ? [tipo] : undefined)} />;
}
