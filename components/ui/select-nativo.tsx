import * as React from "react";
import { cn } from "cn";

/**
 * <select> nativo con la misma caja que <Input> (alto, borde, fondo y radio).
 * En un formulario van uno al lado del otro: con clases propias el select quedaba
 * 8 px más bajo, con otro radio y otro fondo (QA en teléfono, 21 dic).
 */
export const CLASE_SELECT_NATIVO =
  "h-[52px] w-full min-w-0 rounded-full border border-input bg-card px-3.5 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive";

export function SelectNativo({ className, ...props }: React.ComponentProps<"select">) {
  return <select data-slot="select-nativo" className={cn(CLASE_SELECT_NATIVO, className)} {...props} />;
}
