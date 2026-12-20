"use client";

import { useActionState, useState } from "react";
import { dejarResena } from "@/app/futbolero/reservas/[reservaId]/resena";
import { RatingStars } from "@/components/shared/RatingStars";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Aviso } from "@/components/shared/Aviso";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";

export function FormResena({
  reservaId,
  existente,
}: {
  reservaId: string;
  existente: { puntaje: number; comentario: string | null } | null;
}) {
  const [state, formAction, pending] = useActionState(dejarResena.bind(null, reservaId), undefined);
  const [puntaje, setPuntaje] = useState(0);

  if (existente || (state && "exito" in state)) {
    const p = existente?.puntaje ?? puntaje;
    return (
      <Card className="mx-[22px] mb-6 gap-2 px-4 py-4">
        <h2 className="text-[17px] font-bold">Tu reseña</h2>
        <RatingStars puntaje={p} />
        {existente?.comentario && <p className="text-[15px] text-neutral-800">{existente.comentario}</p>}
      </Card>
    );
  }

  return (
    <Card className="mx-[22px] mb-6 gap-3 px-4 py-4">
      <h2 className="text-[17px] font-bold">¿Qué tal la cancha?</h2>
      <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-3">
        <input type="hidden" name="puntaje" value={puntaje} />
        <RatingStars puntaje={puntaje} tamaño="lg" onChange={setPuntaje} />
        <Textarea name="comentario" rows={3} maxLength={500} placeholder="Comentario (opcional)" aria-label="Comentario" />
        {state && "error" in state && <Aviso tono="error">{state.error}</Aviso>}
        <Button type="submit" disabled={pending || puntaje === 0}>
          {pending ? "Enviando…" : "Publicar reseña"}
        </Button>
      </form>
    </Card>
  );
}
