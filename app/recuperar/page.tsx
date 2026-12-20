"use client";

import { useActionState } from "react";
import { recuperarPassword } from "@/app/login/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { Aviso } from "@/components/shared/Aviso";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";

export default function RecuperarPage() {
  const [state, formAction, pending] = useActionState(recuperarPassword, undefined);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col gap-6 px-[22px] pt-[26px] pb-8">
      <BotonVolver href="/login" aria-label="Volver" />
      <div>
        <h1 className="text-[30px] font-bold tracking-[-0.02em]">Recuperar contraseña</h1>
        <p className="mt-1.5 text-base text-neutral-800">
          Te mandamos un enlace para crear una contraseña nueva.
        </p>
      </div>

      {state && "enviado" in state ? (
        <Aviso tono="exito">Si hay una cuenta con ese correo, ya te llegó el enlace.</Aviso>
      ) : (
        <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email" className="text-[14px]">
              Correo
            </Label>
            <Input id="email" type="email" name="email" required autoComplete="email" />
          </div>
          {state && "error" in state && <Aviso tono="error">{state.error}</Aviso>}
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Enviando…" : "Enviar enlace"}
          </Button>
        </form>
      )}
    </div>
  );
}
