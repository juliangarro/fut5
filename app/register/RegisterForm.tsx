"use client";

import Link from "@/components/shared/Enlace";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { registrar } from "./actions";
import { enviarSinReiniciar } from "@/lib/forms/enviarSinReiniciar";
import { CampoContrasena } from "@/components/shared/CampoContrasena";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { BotonVolver } from "@/components/shared/BotonVolver";
import { Aviso } from "@/components/shared/Aviso";
import { cn } from "@/lib/utils";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registrar, undefined);
  const next = useSearchParams().get("next") ?? "";
  const login = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  if (state && "exitoRequiereConfirmacion" in state) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col gap-6 px-[22px] pt-[26px] pb-8">
        <h1 className="text-[30px] font-bold tracking-[-0.02em]">Revisá tu correo</h1>
        <Aviso tono="exito">
          Te mandamos un enlace para confirmar tu cuenta. Abrilo desde este mismo teléfono o computadora.
        </Aviso>
        <Link href={login} className="text-center font-semibold text-terracota-700">
          Volver a entrar
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col gap-6 px-[22px] pt-[26px] pb-8">
      <BotonVolver href={login} aria-label="Volver" />

      <h1 className="text-[30px] font-bold tracking-[-0.02em]">Creá tu cuenta</h1>

      <form action={formAction} onSubmit={enviarSinReiniciar(formAction)} className="flex flex-col gap-5">
        <input type="hidden" name="next" value={next} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="nombre" className="text-[14px]">
            Nombre
          </Label>
          <Input id="nombre" name="nombre" required autoComplete="name" maxLength={80} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className="text-[14px]">
            Correo
          </Label>
          <Input id="email" type="email" name="email" required autoComplete="email" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password" className="text-[14px]">
            Contraseña
          </Label>
          <CampoContrasena id="password" name="password" required minLength={8} autoComplete="new-password" />
          <p className="text-[14px] text-neutral-700">Mínimo 8 caracteres.</p>
        </div>

        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-0.5 text-[15px] font-semibold">¿Cómo vas a usar la app?</legend>
          <RadioGroup name="rol" defaultValue="futbolero" className="gap-2.5">
            <TarjetaRol value="futbolero" titulo="Quiero jugar" descripcion="Buscar canchas y reservar" />
            <TarjetaRol value="admin_cancha" titulo="Tengo una cancha" descripcion="Publicar horarios y cobrar" />
          </RadioGroup>
        </fieldset>

        <label className="flex items-start gap-3 text-[15px]">
          <input type="checkbox" name="acepta_terminos" required className="mt-1 size-5 accent-brand" />
          <span>
            Acepto los{" "}
            <Link href="/legal/terminos" target="_blank" className="font-semibold text-terracota-700 underline">
              términos de uso
            </Link>{" "}
            y autorizo el tratamiento de mis datos según el{" "}
            <Link href="/legal/privacidad" target="_blank" className="font-semibold text-terracota-700 underline">
              aviso de privacidad
            </Link>
            .
          </span>
        </label>

        {state && "error" in state && <Aviso tono="error">{state.error}</Aviso>}

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Creando…" : "Crear cuenta"}
        </Button>
      </form>
    </div>
  );
}

function TarjetaRol({ value, titulo, descripcion }: { value: string; titulo: string; descripcion: string }) {
  return (
    <Label
      className={cn(
        "flex min-h-[60px] cursor-pointer items-center gap-3 rounded-fila border border-border px-4 py-3",
        "has-data-checked:border-2 has-data-checked:border-brand has-data-checked:bg-terracota-100 has-data-checked:py-[11px]"
      )}
    >
      <RadioGroupItem
        value={value}
        className="size-[22px] shrink-0 border-neutral-600 data-checked:border-brand data-checked:bg-brand"
      />
      <span>
        <span className="block text-[16px] font-bold text-foreground">{titulo}</span>
        <span className="block text-[14px] text-neutral-700">{descripcion}</span>
      </span>
    </Label>
  );
}
