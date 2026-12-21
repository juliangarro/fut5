"use client";

import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function BotonCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      // El botón ya dice "Copiado" (y lo anuncia). Un aviso aparte tapaba
      // "Ya pagué, adjuntar comprobante" en un teléfono (QA a 375 px, 21 dic).
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("No se pudo copiar. Copiá el número manualmente.");
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={copiar}
      className="h-11 border-terracota-300 bg-background"
    >
      {copiado ? <Check /> : <Copy />}
      <span aria-live="polite">{copiado ? "Copiado" : "Copiar"}</span>
    </Button>
  );
}
