"use client";

import { useState, useTransition } from "react";
import { RatingStars } from "@/components/shared/RatingStars";
import { Aviso } from "@/components/shared/Aviso";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Resultado = { ok: true } | { error: string };

export function CalificarCancha({
  reservaId,
  nombreCancha,
  puntajeExistente,
  onCalificar,
}: {
  reservaId: string;
  nombreCancha: string;
  puntajeExistente?: number | null;
  onCalificar: (reservaId: string, puntaje: number) => Promise<Resultado>;
}) {
  const [puntaje, setPuntaje] = useState(0);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (puntajeExistente) {
    return (
      <Card className="flex-row items-center justify-between gap-3 px-4 py-3.5">
        <p className="text-[15px] font-semibold">Tu calificación</p>
        <RatingStars puntaje={puntajeExistente} />
      </Card>
    );
  }

  if (enviado) {
    return <Aviso tono="exito">¡Gracias! Tu calificación ayuda a otros futboleros.</Aviso>;
  }

  function enviar() {
    setError(null);
    startTransition(async () => {
      const resultado = await onCalificar(reservaId, puntaje);
      if ("error" in resultado) setError(resultado.error);
      else setEnviado(true);
    });
  }

  return (
    <Card className="gap-4 px-4 py-4">
      <div>
        <p className="text-[17px] font-bold">¿Cómo estuvo {nombreCancha}?</p>
        <p className="text-[15px] text-muted-foreground">Tu calificación ayuda a otros a elegir dónde jugar.</p>
      </div>
      <RatingStars puntaje={puntaje} tamaño="lg" onChange={setPuntaje} />
      {error && <Aviso tono="error">{error}</Aviso>}
      <Button type="button" size="lg" disabled={puntaje === 0 || pending} onClick={enviar}>
        {pending ? "Enviando…" : "Enviar calificación"}
      </Button>
    </Card>
  );
}
