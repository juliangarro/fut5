"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

// Botón de envío para formularios de Server Components: se deshabilita y
// cambia el texto mientras la acción corre, así un segundo toque no manda
// el formulario dos veces y la persona ve que algo está pasando.
export function BotonEnviar({
  children,
  enviando,
  className,
}: {
  children: React.ReactNode;
  enviando: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className={className} disabled={pending} aria-busy={pending}>
      {pending ? enviando : children}
    </Button>
  );
}
