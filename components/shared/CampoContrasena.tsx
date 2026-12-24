"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

/** Contraseña con el botón de verla: en el teléfono es fácil equivocarse y no darse cuenta. */
export function CampoContrasena(props: Omit<ComponentProps<typeof Input>, "type" | "className">) {
  const [visible, setVisible] = useState(false);
  const Icono = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} className="pr-14" />
      <button
        type="button"
        aria-label={visible ? "Ocultar clave" : "Mostrar clave"}
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-1 my-auto flex size-11 items-center justify-center rounded-full text-neutral-700"
      >
        <Icono className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}
