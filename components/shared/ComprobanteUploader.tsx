"use client";

import { useEffect, useRef, useState } from "react";
import { ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Aviso } from "@/components/shared/Aviso";
import { cn } from "@/lib/utils";
import { comprimirImagen } from "@/lib/comprimirImagen";

const REINTENTOS_MAXIMOS = 3;
const TIMEOUT_MS = 20_000;
const TIPOS = ["image/jpeg", "image/png", "image/webp"];

async function subirConReintentos(
  reservaId: string,
  file: File
): Promise<{ ok: boolean; error?: string }> {
  const formData = new FormData();
  formData.append("file", file);

  for (let intento = 1; intento <= REINTENTOS_MAXIMOS; intento++) {
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    try {
      const res = await fetch(`/api/reservas/${reservaId}/comprobante`, {
        method: "POST",
        body: formData,
        signal: timeout,
      });
      if (res.ok) return { ok: true };
      // Cuerpo no-JSON (ej. página de error de un proxy) no debe leerse como
      // "sin conexión": informamos según el status en vez de reintentar a ciegas.
      const json = await res.json().catch(() => null);
      if (res.status < 500) {
        return { ok: false, error: json?.error ?? "No se pudo subir la captura." };
      }
      // 5xx: reintentar (probable problema de conectividad, contexto real en Costa Rica — ver 7.5/10.9)
    } catch {
      // fetch falló o se colgó (sin conexión / timeout) — reintentar
    }
    if (intento < REINTENTOS_MAXIMOS) {
      await new Promise((r) => setTimeout(r, 1000 * intento));
    }
  }
  return { ok: false, error: "No se pudo subir la captura. Revisá tu conexión e intentá de nuevo." };
}

// Vista previa antes de enviar, y nunca perder la imagen ya elegida por un
// error de red (SPEC 7.3): el File queda en estado local durante todo el ciclo
// de reintento.
//
// El input va SIN `capture`: con capture="environment" Android abre la cámara
// directo y no deja elegir la captura del SINPE, que está en la galería.
export function ComprobanteUploader({
  reservaId,
  onExito,
}: {
  reservaId: string;
  onExito?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [estado, setEstado] = useState<
    "idle" | "comprimiendo" | "listo" | "subiendo" | "error" | "enviado"
  >("idle");
  const [error, setError] = useState<string | null>(null);
  const [grande, setGrande] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function elegirArchivo(file: File) {
    // `accept` es solo una sugerencia: el explorador de archivos deja elegir un PDF.
    if (!TIPOS.includes(file.type)) {
      setError("Ese archivo no es una imagen. Elegí la captura en JPG, PNG o WEBP.");
      return;
    }
    setEstado("comprimiendo");
    setError(null);
    const comprimido = await comprimirImagen(file);
    setArchivo(comprimido);
    setPreviewUrl(URL.createObjectURL(comprimido));
    setEstado("listo");
  }

  async function enviar() {
    if (!archivo) return;
    setEstado("subiendo");
    setError(null);
    const resultado = await subirConReintentos(reservaId, archivo);
    if (!resultado.ok) {
      setEstado("error");
      setError(resultado.error ?? "Error desconocido");
      return;
    }
    // Feedback inmediato e independiente de quién use este componente: no
    // depender solo de onExito (navega) ni del evento realtime del padre
    // (puede tardar o no estar habilitado) para confirmarle al futbolero
    // que la subida sí funcionó.
    setEstado("enviado");
    onExito?.();
  }

  if (estado === "enviado") {
    return <Aviso tono="exito">Captura enviada. La cancha ya la puede revisar.</Aviso>;
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={TIPOS.join(",")}
      aria-label="Captura del pago"
      className="hidden"
      onChange={(e) => {
        const file = e.target.files?.[0];
        // Permite volver a elegir el mismo archivo.
        e.target.value = "";
        if (file) elegirArchivo(file);
      }}
    />
  );

  if (!archivo || !previewUrl) {
    return (
      <div className="flex flex-col gap-3">
        {input}
        {error && <Aviso tono="error">{error}</Aviso>}
        <Button
          size="lg"
          className="w-full"
          aria-busy={estado === "comprimiendo"}
          disabled={estado === "comprimiendo"}
          onClick={() => inputRef.current?.click()}
        >
          <ImageUp className="size-5" aria-hidden="true" />
          {estado === "comprimiendo" ? "Preparando…" : "Elegir la captura"}
        </Button>
      </div>
    );
  }

  const ocupado = estado === "subiendo" || estado === "comprimiendo";
  return (
    <div className="flex flex-col gap-3.5">
      {input}
      <div className={cn("flex gap-3.5", grande ? "flex-col" : "items-center")}>
        <button
          type="button"
          aria-expanded={grande}
          aria-label={grande ? "Achicar la captura" : "Agrandar la captura"}
          onClick={() => setGrande((g) => !g)}
          className={cn("shrink-0 overflow-hidden rounded-slot bg-background", grande ? "w-full" : "h-[170px] w-[112px]")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Captura del pago que elegiste"
            className={cn("w-full object-contain", grande ? "max-h-[70dvh]" : "h-full")}
          />
        </button>
        <div className="flex flex-col items-start gap-1">
          <p className="text-[16px]">¿Se leen bien el monto y el número?</p>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => inputRef.current?.click()}
            className="min-h-11 text-[16px] font-semibold text-terracota-700 disabled:opacity-50"
          >
            Cambiar captura
          </button>
        </div>
      </div>

      {error && <Aviso tono="error">{error}</Aviso>}

      <Button size="lg" className="w-full" disabled={ocupado} aria-busy={ocupado} onClick={enviar}>
        {estado === "subiendo" ? "Enviando…" : estado === "error" ? "Intentar de nuevo" : "Enviar a la cancha"}
      </Button>
    </div>
  );
}
