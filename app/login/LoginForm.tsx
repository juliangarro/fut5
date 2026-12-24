"use client";

import Link from "@/components/shared/Enlace";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { login } from "./actions";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";
import { CampoContrasena } from "@/components/shared/CampoContrasena";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { Aviso } from "@/components/shared/Aviso";

export function LoginForm() {
  const searchParams = useSearchParams();
  const errorUrl = searchParams.get("error");
  const next = searchParams.get("next") ?? "";
  const sesionCerrada = searchParams.get("sesion") === "cerrada";
  const [state, formAction, pending] = useActionState(login, undefined);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col gap-6 px-[22px] pt-[26px] pb-8">
      <BotonVolver href="/" aria-label="Volver" />

      <div>
        <h1 className="text-[30px] font-bold tracking-[-0.02em]">Entrá a tu cuenta</h1>
        <p className="mt-1.5 text-base text-neutral-800">Con tu correo y contraseña.</p>
      </div>

      {errorUrl === "link_invalido" && <Aviso tono="atencion">Ese enlace ya no es válido o expiró.</Aviso>}
      {sesionCerrada && !next && <Aviso tono="exito">Cerraste sesión. Cuando quieras, entrá de nuevo.</Aviso>}
      {next && !sesionCerrada && !errorUrl && (
        <Aviso tono="info">Entrá a tu cuenta para seguir donde estabas.</Aviso>
      )}

      <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-5">
        <input type="hidden" name="next" value={next} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className="text-[14px]">
            Correo
          </Label>
          <Input id="email" type="email" name="email" required autoComplete="email" defaultValue={state?.email} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password" className="text-[14px]">
            Contraseña
          </Label>
          <CampoContrasena id="password" name="password" required autoComplete="current-password" />
        </div>

        {state?.error && <Aviso tono="error">{state.error}</Aviso>}

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Entrando…" : "Entrar"}
        </Button>
      </form>

      <div className="flex flex-col items-center gap-3 text-[15px]">
        <Link href="/recuperar" className="-my-2 inline-block py-2 font-semibold text-terracota-700">
          ¿Olvidaste tu contraseña?
        </Link>
        <p className="text-neutral-800">
          ¿No tenés cuenta?{" "}
          <Link
            href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}
            className="font-semibold text-terracota-700"
          >
            Creala acá
          </Link>
        </p>
      </div>
    </div>
  );
}
