"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { comprimirImagen } from "@/lib/comprimirImagen";
import { Avatar } from "@/components/shared/Avatar";

export function FotoPerfil({ userId, nombre, fotoUrlInicial }: { userId: string; nombre: string; fotoUrlInicial: string | null }) {
  const [fotoUrl, setFotoUrl] = useState(fotoUrlInicial);
  const [subiendo, setSubiendo] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function subir(file: File) {
    setSubiendo(true);
    const supabase = createClient();
    try {
      const comprimido = await comprimirImagen(file);
      const extension = comprimido.type === "image/png" ? "png" : "jpg";
      const path = `${userId}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from("avatares").upload(path, comprimido, { contentType: comprimido.type });
      if (error) throw error;
      const { error: errorPerfil } = await supabase.from("usuarios").update({ foto_path: path }).eq("id", userId);
      if (errorPerfil) throw errorPerfil;
      setFotoUrl(supabase.storage.from("avatares").getPublicUrl(path).data.publicUrl);
      toast.success("Foto actualizada.");
    } catch {
      toast.error("No se pudo subir la foto. Probá con otra imagen (máx. 2 MB).");
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      className="relative mx-auto"
      aria-label="Cambiar foto de perfil"
      disabled={subiendo}
    >
      <Avatar nombre={nombre} fotoUrl={fotoUrl} className="size-20 text-2xl" />
      <span className="absolute right-0 bottom-0 flex size-7 items-center justify-center rounded-full bg-brand text-white">
        {subiendo ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
      </span>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && subir(e.target.files[0])}
      />
    </button>
  );
}
