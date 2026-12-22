"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Camera, Copy, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { comprimirImagen } from "@/lib/comprimirImagen";
import { enlaceWhatsApp, textoInvitacion } from "@/lib/equipos";
import { guardarImagenEquipo, quitarMiembro, renovarEnlace } from "@/app/futbolero/equipos/actions";
import { Button } from "@/components/ui/button";
import { BotonConConfirmacion } from "@/components/shared/BotonConConfirmacion";
import { useAvisoAlTerminar } from "@/lib/hooks/useAvisoAlTerminar";

export function InvitarEquipo({ nombre, url, esCapitan, equipoId }: { nombre: string; url: string; esCapitan: boolean; equipoId: string }) {
  const [pending, startTransition] = useTransition();
  const avisar = useAvisoAlTerminar(pending);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button nativeButton={false} render={<a href={enlaceWhatsApp(textoInvitacion(nombre, url))} target="_blank" rel="noopener noreferrer" />}>
          <MessageCircle className="size-4" /> Invitar por WhatsApp
        </Button>
        <Button
          variant="outline"
          onClick={() => navigator.clipboard.writeText(url).then(() => toast.success("Enlace copiado."), () => toast.error("No se pudo copiar."))}
        >
          <Copy className="size-4" /> Copiar enlace
        </Button>
      </div>
      {esCapitan && (
        <button
          type="button"
          className="-my-2 self-start py-2 text-[14px] text-terracota-700 underline"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await renovarEnlace(equipoId);
              avisar("Enlace nuevo listo. El anterior ya no sirve.");
            })
          }
        >
          Generar un enlace nuevo (invalida el anterior)
        </button>
      )}
    </div>
  );
}

export function ImagenEquipo({ equipoId, children }: { equipoId: string; children: React.ReactNode }) {
  const [subiendo, setSubiendo] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  async function subir(file: File) {
    setSubiendo(true);
    try {
      const supabase = createClient();
      const comprimido = await comprimirImagen(file);
      const path = `${equipoId}/${crypto.randomUUID()}.${comprimido.type === "image/png" ? "png" : "jpg"}`;
      const { error } = await supabase.storage.from("equipos").upload(path, comprimido, { contentType: comprimido.type });
      if (error) throw error;
      await guardarImagenEquipo(equipoId, path);
    } catch {
      toast.error("No se pudo subir la imagen (máx. 2 MB).");
    } finally {
      setSubiendo(false);
    }
  }
  return (
    <button type="button" className="relative" onClick={() => ref.current?.click()} disabled={subiendo} aria-label="Cambiar imagen del equipo">
      {children}
      <span className="absolute right-0 bottom-0 flex size-7 items-center justify-center rounded-full bg-brand text-white">
        <Camera className="size-4" />
      </span>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && subir(e.target.files[0])} />
    </button>
  );
}

export function BotonQuitarMiembro({ equipoId, userId, texto }: { equipoId: string; userId: string; texto: string }) {
  const [pending, startTransition] = useTransition();
  const salir = texto === "Salir";
  return (
    <BotonConConfirmacion
      size="sm"
      variant="ghost"
      // El botón fantasma tiene relleno propio: sin esto, "Quitar" quedaba más
      // adentro que "Organiza" en la misma columna.
      className="-mr-2.5"
      cargando={pending}
      titulo={salir ? "¿Salir del equipo?" : "¿Quitar a esta persona del equipo?"}
      descripcion={salir ? "Para volver vas a necesitar el enlace de invitación." : "Deja de ver los partidos del equipo. Puede volver con el enlace."}
      textoConfirmar={salir ? "Salir" : "Quitar"}
      onConfirmar={() =>
        startTransition(async () => {
          try {
            await quitarMiembro(equipoId, userId);
          } catch {
            toast.error("No se pudo completar.");
          }
        })
      }
    >
      {texto}
    </BotonConConfirmacion>
  );
}
