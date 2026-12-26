"use client";

import Link from "@/components/shared/Enlace";
import { useCallback, useEffect, useRef, useState } from "react";
import { CierreAporte } from "@/components/pago/CierreAporte";
import { Aviso } from "@/components/shared/Aviso";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { comprimirImagen } from "@/lib/comprimirImagen";
import { yaEmpezoCR } from "@/lib/fecha";
import { formatearColones, formatearFechaLarga, formatearRangoHoras, iniciales } from "@/lib/formato";
import { formatearTelefono } from "@/lib/telefono";
import { Paperclip } from "lucide-react";

type Resumen = {
  reserva: { id: string; estado: string; monto: number };
  cancha: { nombre: string; numeroSinpe: string } | null;
  slot: { fecha: string; horaInicio: string; horaFin: string };
  organizadorNombre: string;
  cantidadAportes: number;
  montoPorAporte: number;
  aportesConfirmados: number;
  aportes: { id: string; nombre: string; estado: string; motivoRechazo?: string | null }[];
};

type MiAporte = { id: string; monto: number };
type MiPago = MiAporte & { nombre: string; estado: string; motivoRechazo?: string | null };

// Quien sale a hacer el SINPE y vuelve sigue con su mismo pago, y quien paga
// por varias personas ve todos los que hizo. Si el navegador no deja guardar,
// la página anda igual, solo no recuerda.
const claveGuardada = (token: string) => `dale-aporte-${token}`;

function leerMisAportes(token: string): MiAporte[] {
  try {
    const v = JSON.parse(localStorage.getItem(claveGuardada(token)) ?? "[]");
    // Antes se guardaba uno solo, sin lista.
    return (Array.isArray(v) ? v : [v])
      .filter((a) => typeof a?.id === "string" && typeof a?.monto === "number")
      .map(({ id, monto }) => ({ id, monto }));
  } catch {
    return [];
  }
}

function guardarMisAportes(token: string, aportes: MiAporte[]) {
  try {
    localStorage.setItem(claveGuardada(token), JSON.stringify(aportes));
  } catch {
    // sin almacenamiento
  }
}

const estaEnviado = (p: MiPago) => p.estado === "comprobante_subido" || p.estado === "confirmado";

const REINTENTOS_MAXIMOS = 3;

async function subirComprobante(
  token: string,
  aporteId: string,
  file: File
): Promise<{ ok: boolean; error?: string; perdido?: boolean }> {
  const formData = new FormData();
  formData.append("file", file);

  for (let intento = 1; intento <= REINTENTOS_MAXIMOS; intento++) {
    try {
      const res = await fetch(`/api/pago/${token}/aportes/${aporteId}/comprobante`, {
        method: "POST",
        body: formData,
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) return { ok: true };
      const json = await res.json().catch(() => null);
      if (res.status === 404) return { ok: false, perdido: true };
      if (res.status < 500) return { ok: false, error: json?.error ?? "Error al subir el comprobante." };
    } catch {
      // sin conexión / timeout — reintentar
    }
    if (intento < REINTENTOS_MAXIMOS) await new Promise((r) => setTimeout(r, 1000 * intento));
  }
  return { ok: false, error: "No se pudo subir el comprobante. Revisá tu conexión e intentá de nuevo." };
}

function Cargando() {
  return <p className="px-5 pt-16 text-center text-[15px] text-muted-foreground">Cargando…</p>;
}

function LinkNoEncontrado() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 px-5 pt-16">
      <Aviso tono="error">
        Este link ya no está disponible. Pedile al organizador que te comparta uno nuevo.
      </Aviso>
      <Link href="/" className="font-semibold text-terracota-700">
        Ir al inicio
      </Link>
    </div>
  );
}

function FormularioNombre({
  token,
  montoPorAporte,
  onListo,
}: {
  token: string;
  montoPorAporte: number;
  onListo: (aporte: MiAporte & { nombre: string }) => void;
}) {
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("Escribí tu nombre.");
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const res = await fetch(`/api/pago/${token}/aportes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nombre.trim(), telefono: telefono.trim() || undefined }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        setError(json?.error ?? "No se pudo registrar tu pago. Intentá de nuevo.");
        return;
      }
      onListo({ id: json.aporteId, monto: json.monto, nombre: nombre.trim() });
    } catch {
      setError("No se pudo registrar tu pago. Revisá tu conexión e intentá de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nombre-aporte">Tu nombre</Label>
        <Input
          id="nombre-aporte"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={60}
          placeholder="Ej. Fabián Rojas"
          autoFocus
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="telefono-aporte">Tu teléfono (opcional)</Label>
        <Input
          id="telefono-aporte"
          type="tel"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
          placeholder="Para avisarte si algo falla"
        />
      </div>
      {error && <Aviso tono="error">{error}</Aviso>}
      <Button type="submit" size="lg" disabled={cargando}>
        {cargando ? "Un momento…" : `Voy a pagar ${formatearColones(montoPorAporte)}`}
      </Button>
    </form>
  );
}

function UploaderAporte({
  token,
  aporteId,
  onEnviado,
  onPerdido,
}: {
  token: string;
  aporteId: string;
  onEnviado: () => void;
  onPerdido: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [estado, setEstado] = useState<"idle" | "listo" | "subiendo" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function elegirArchivo(file: File) {
    const comprimido = await comprimirImagen(file);
    setArchivo(comprimido);
    setPreviewUrl(URL.createObjectURL(comprimido));
    setEstado("listo");
  }

  async function enviar() {
    if (!archivo) return;
    setEstado("subiendo");
    setError(null);
    const resultado = await subirComprobante(token, aporteId, archivo);
    if (resultado.perdido) return onPerdido();
    if (!resultado.ok) {
      setEstado("error");
      setError(resultado.error ?? "Error desconocido");
      return;
    }
    onEnviado();
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) elegirArchivo(file);
        }}
      />

      {previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previewUrl} alt="Comprobante de pago SINPE" className="h-[220px] w-full rounded-card bg-card object-contain" />
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex items-center gap-3.5 rounded-card border-1.5 border-dashed border-neutral-500 bg-card px-4 py-4 text-left"
        >
          <Paperclip className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="text-[14px] text-muted-foreground">Tocá para subir la captura del SINPE</span>
        </button>
      )}

      {estado === "error" && error && <Aviso tono="error">{error}</Aviso>}

      <div className="flex gap-2">
        {previewUrl && (
          <Button type="button" variant="outline" size="lg" onClick={() => inputRef.current?.click()}>
            Cambiar
          </Button>
        )}
        <Button type="button" className="min-w-0 flex-1" size="lg" disabled={!archivo || estado === "subiendo"} onClick={enviar}>
          {estado === "subiendo" ? "Enviando…" : "Enviar comprobante"}
        </Button>
      </div>
    </div>
  );
}

export function PaginaAporte({ token, conSesion = false }: { token: string; conSesion?: boolean }) {
  const [resumen, setResumen] = useState<Resumen | null | "error">(null);
  const [pagos, setPagos] = useState<MiPago[]>([]);
  const [perdido, setPerdido] = useState(false);
  // "auto": lo que falte terminar o, si no falta nada, el cierre.
  const [vista, setVista] = useState<"auto" | "otra" | "cierre">("auto");

  // El resumen del cobro y cómo van los pagos hechos desde este teléfono.
  const cargar = useCallback(() => {
    const guardados = leerMisAportes(token);
    const ids = guardados.map((g) => g.id).join();
    return fetch(`/api/pago/${token}${ids ? `?aporte=${ids}` : ""}`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((r: Resumen) => {
        // Se anotó otro pago mientras llegaba la respuesta: esta ya no vale.
        if (leerMisAportes(token).map((g) => g.id).join() !== ids) return;
        setPagos(
          guardados.flatMap((g) => {
            const a = r.aportes.find((x) => x.id === g.id);
            return a ? [{ ...g, nombre: a.nombre, estado: a.estado, motivoRechazo: a.motivoRechazo }] : [];
          })
        );
        setResumen(r);
      });
  }, [token]);

  useEffect(() => {
    cargar().catch(() => setResumen("error"));
  }, [cargar]);

  const enviados = pagos.filter(estaEnviado);
  const porTerminar = pagos.find((p) => !estaEnviado(p));
  const enCierre = vista === "cierre" || (vista === "auto" && !porTerminar && enviados.length > 0);

  // Quien deja la página abierta y vuelve ve cómo va su pago, sin recargar.
  useEffect(() => {
    if (!enCierre) return;
    const alVolver = () => {
      if (document.visibilityState === "visible") cargar().catch(() => {});
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [enCierre, cargar]);

  if (resumen === null) return <Cargando />;
  if (resumen === "error") return <LinkNoEncontrado />;
  if (resumen.reserva.estado !== "creada" || enCierre) {
    return (
      <CierreAporte
        reserva={resumen.reserva.estado}
        pagos={pagos}
        jugado={yaEmpezoCR(resumen.slot.fecha, resumen.slot.horaFin)}
        canchaNombre={resumen.cancha?.nombre ?? "Cancha"}
        slot={resumen.slot}
        organizadorNombre={resumen.organizadorNombre}
        confirmados={resumen.aportesConfirmados}
        cantidad={resumen.cantidadAportes}
        conSesion={conSesion}
        otroPago={otroPago()}
      />
    );
  }

  // El cierre y el formulario son la misma ruta: se vuelve arriba a mano.
  function irA(destino: typeof vista) {
    setVista(destino);
    window.scrollTo(0, 0);
  }

  /** Lo que se puede hacer desde el cierre además de salir. */
  function otroPago() {
    if (resumen === null || resumen === "error" || resumen.reserva.estado !== "creada") return undefined;
    if (porTerminar) {
      return {
        texto: porTerminar.estado === "rechazado" ? "Enviar otra captura" : "Terminar el otro pago",
        alTocar: () => irA("auto"),
      };
    }
    return resumen.montoPorAporte > 0
      ? { texto: "Pagar la parte de otra persona", alTocar: () => irA("otra") }
      : undefined;
  }

  function empezar(aporte: MiAporte & { nombre: string }) {
    guardarMisAportes(token, [...leerMisAportes(token), { id: aporte.id, monto: aporte.monto }]);
    setPerdido(false);
    setVista("auto");
    setPagos((previos) => [...previos, { ...aporte, estado: "pendiente" }]);
  }

  function soltar(id: string) {
    guardarMisAportes(token, leerMisAportes(token).filter((a) => a.id !== id));
    setPagos((previos) => previos.filter((p) => p.id !== id));
    setVista("otra");
    // Lo que falta pudo cambiar mientras tanto.
    cargar().catch(() => {});
  }

  const actual = vista === "otra" ? undefined : porTerminar;
  const cubierto = !actual && resumen.montoPorAporte === 0;
  const otros = resumen.aportes.filter((a) => a.estado === "confirmado").slice(0, 3);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 pt-10 pb-10">
      <div className="flex flex-col gap-1 rounded-card bg-terracota-900 px-[18px] py-[18px] text-terracota-100">
        <span className="text-[12px] opacity-80">{resumen.organizadorNombre} te invitó a jugar</span>
        <span className="text-[18px] font-extrabold">{resumen.cancha?.nombre ?? "Cancha"}</span>
        <span className="text-[13px] opacity-85">
          {formatearFechaLarga(resumen.slot.fecha)} · {formatearRangoHoras(resumen.slot.horaInicio, resumen.slot.horaFin)}
        </span>
        {otros.length > 0 && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex">
              {otros.map((a, i) => (
                <span
                  key={a.id}
                  className="-ml-1.5 flex size-5 items-center justify-center rounded-full border-2 border-terracota-900 bg-sage-500 text-[8.5px] font-bold text-white first:ml-0"
                  style={{ zIndex: otros.length - i }}
                >
                  {iniciales(a.nombre)}
                </span>
              ))}
            </div>
            <span className="text-[11.5px] opacity-90">
              {resumen.aportesConfirmados} de {resumen.cantidadAportes} ya pagaron su parte
            </span>
          </div>
        )}
      </div>

      {resumen.montoPorAporte > 0 && (
      <div className="flex flex-col items-center gap-1 rounded-card bg-terracota-100 px-[18px] py-5 text-center">
        <span className="text-[12px] font-semibold text-terracota-800">Te toca pagar</span>
        <span className="text-[34px] font-extrabold text-terracota-900">
          {formatearColones(actual?.monto ?? resumen.montoPorAporte)}
        </span>
        {resumen.cancha && (
          <div className="mt-1.5 flex w-full items-center justify-between gap-3 rounded-[14px] bg-white px-3.5 py-2.5">
            <div className="text-left">
              <div className="text-[10px] font-bold uppercase tracking-wide text-terracota-800 opacity-75">
                SINPE Móvil
              </div>
              <div className="text-[15px] whitespace-nowrap font-bold text-terracota-900">{formatearTelefono(resumen.cancha.numeroSinpe)}</div>
            </div>
            <div className="text-right text-[10px] font-bold uppercase tracking-wide text-terracota-800 opacity-75">
              a nombre de
              <br />
              {resumen.cancha.nombre}
            </div>
          </div>
        )}
      </div>
      )}

      {perdido && !actual && (
        <Aviso tono="atencion">No encontramos tu registro anterior. Escribí tu nombre otra vez y enviá la misma captura.</Aviso>
      )}
      {cubierto ? (
        <Aviso tono="info">Ya se completó el monto de este partido, así que no hace falta pagar.</Aviso>
      ) : !actual ? (
        <FormularioNombre token={token} montoPorAporte={resumen.montoPorAporte} onListo={empezar} />
      ) : (
        <>
          {actual.estado === "rechazado" && (
            <Aviso tono="error">La cancha rechazó tu comprobante{actual.motivoRechazo ? `: “${actual.motivoRechazo}”` : ""}. Revisá el pago y enviá la captura de nuevo.</Aviso>
          )}
          {resumen.montoPorAporte === 0 && (
            <Aviso tono="atencion">
              El grupo ya completó el monto. Si todavía no pagaste, no hace falta. Si ya hiciste el SINPE, enviá la captura para que la cancha lo sepa.
            </Aviso>
          )}
          <UploaderAporte
            key={actual.id}
            token={token}
            aporteId={actual.id}
            onEnviado={() => {
              setPagos((previos) => previos.map((p) => (p.id === actual.id ? { ...p, estado: "comprobante_subido", motivoRechazo: null } : p)));
              window.scrollTo(0, 0);
              cargar().catch(() => {});
            }}
            onPerdido={() => {
              setPerdido(true);
              soltar(actual.id);
            }}
          />
        </>
      )}

      {enviados.length > 0 && (
        <button type="button" onClick={() => irA("cierre")} className="min-h-11 text-[15px] font-semibold text-terracota-700">
          {enviados.length > 1 ? "Volver a mis pagos" : "Volver a mi pago"}
        </button>
      )}

      <Aviso tono="info">
        No necesitás cuenta ni instalar nada. Tu comprobante queda ligado a esta reserva y el
        organizador lo ve al instante.
      </Aviso>
    </div>
  );
}
