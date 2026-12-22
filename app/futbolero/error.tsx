"use client";

import { PantallaError } from "@/components/shared/PantallaError";

// Una pantalla que falla al cargar muestra esto dentro del layout, sin perder la navegación.
export default function ErrorPantalla({ retry }: { error: unknown; retry: () => void }) {
  return <PantallaError retry={retry} hrefInicio="/futbolero" />;
}
