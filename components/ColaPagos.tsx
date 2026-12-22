"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CircleCheckBig } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { formatearColones, formatearDiaCorto, formatearHora, primeraMayuscula } from "@/lib/formato";
import { formatearTelefono } from "@/lib/telefono";

export type Pago = {
  /** Un aporte es la parte de un amigo en un cobro grupal: no tiene cuenta. */
  tipo: "reserva" | "aporte";
  id: string;
  nombre: string;
  telefono: string | null;
  canchaNombre: string;
  /** Quién armó el cobro grupal; solo en aportes. */
  organizador?: string;
  fecha: string;
  horaInicio: string;
  monto: number;
  comprobanteUrlFirmada: string | null;
};

const clave = (p: Pago) => `${p.tipo}-${p.id}`;

/** "Sáb 26, 11:00 a.m. · El Sol Norte" */
const cuando = (p: Pago, hoy: string) => `${primeraMayuscula(formatearDiaCorto(p.fecha, hoy))}, ${formatearHora(p.horaInicio)} · ${p.canchaNombre}`;

/** Todos los pagos por revisar, uno abierto a la vez: ¿te llegó, sí o no? */
export function ColaPagos({ pagos: delServidor, hoy, abrir }: { pagos: Pago[]; hoy: string; /** Reserva a mostrar primero, al venir de un aviso. */ abrir?: string }) {
  // Lo ya resuelto sale al instante; el refresh del servidor lo quita igual.
  const [resueltos, setResueltos] = useState<ReadonlySet<string>>(() => new Set());
  const [abierto, setAbierto] = useState<string | null>(abrir ? `reserva-${abrir}` : null);
  const pagos = delServidor.filter((p) => !resueltos.has(clave(p)));
  const actual = pagos.find((p) => clave(p) === abierto) ?? pagos[0];

  return (
    <div className="flex flex-col gap-5 px-5 pt-[52px] pb-8 lg:max-w-2xl lg:px-0 lg:pt-0">
      <h1 className="text-2xl font-bold lg:text-[32px]">Pagos por revisar</h1>
      {!actual ? (
        <div data-pagos-al-dia>
          <EmptyState icono={CircleCheckBig} titulo="No hay pagos por revisar" tono="positivo" />
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {pagos.map((p) => (
            <li key={clave(p)}>
              {p === actual ? (
                <PagoAbierto pago={p} hoy={hoy} onResuelto={() => setResueltos((prev) => new Set(prev).add(clave(p)))} />
              ) : (
                <button
                  type="button"
                  aria-expanded={false}
                  onClick={() => setAbierto(clave(p))}
                  className="flex min-h-[72px] w-full items-center gap-3 rounded-panel bg-card px-5 py-3 text-left hover:bg-accent"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[18px] font-bold break-words">{p.nombre}</span>
                    <span className="block text-[16px] text-neutral-800">{cuando(p, hoy)}</span>
                  </span>
                  <span className="shrink-0 text-[17px] font-semibold">{formatearColones(p.monto)}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PagoAbierto({ pago: p, hoy, onResuelto }: { pago: Pago; hoy: string; onResuelto: () => void }) {
  const router = useRouter();
  const [refrescando, startTransition] = useTransition();
  // Mientras viaja el pedido los botones quedan apagados: un doble toque no manda dos.
  const [enviando, setEnviando] = useState(false);
  const pending = enviando || refrescando;
  const [rechazando, setRechazando] = useState(false);
  const [fotoAbierta, setFotoAbierta] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function enviar(accion: "confirmar" | "rechazar", exito: string) {
    setEnviando(true);
    try {
      const res = await fetch(`/api/${p.tipo === "reserva" ? "reservas" : "aportes"}/${p.id}/${accion}`, {
        method: "POST",
        ...(accion === "rechazar" && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ motivo }),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error ?? "No se pudo guardar. Intentá de nuevo.");
        return;
      }
      setRechazando(false);
      toast.success(exito);
      onResuelto();
      startTransition(() => router.refresh());
    } catch {
      toast.error("No se pudo guardar. Revisá tu conexión e intentá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  function rechazar() {
    if (!motivo.trim()) return setError("Escribí por qué.");
    enviar("rechazar", "Pago rechazado");
  }

  return (
    <article aria-label={`Pago de ${p.nombre}`} className="flex flex-col gap-5 rounded-panel border border-terracota-300 bg-card px-5 py-5 sm:flex-row">
      {p.comprobanteUrlFirmada ? (
        <button
          type="button"
          onClick={() => setFotoAbierta(true)}
          className="h-[214px] w-[168px] shrink-0 self-center overflow-hidden rounded-[22px] sm:self-start"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.comprobanteUrlFirmada} alt={`Comprobante de ${p.nombre}: tocá para verlo grande`} className="size-full object-cover" />
        </button>
      ) : (
        <div className="flex h-[214px] w-[168px] shrink-0 items-center justify-center self-center rounded-[22px] bg-muted text-[15px] text-muted-foreground sm:self-start">
          Sin comprobante
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div>
          <h2 className="text-[26px] leading-tight font-bold">¿Te llegaron {formatearColones(p.monto)}?</h2>
          <p className="mt-2 text-[18px] font-semibold break-words">{p.nombre}</p>
          <p className="text-[16px] text-neutral-800">{cuando(p, hoy)}</p>
          {p.organizador && <p className="text-[16px] break-words text-neutral-800">Su parte del partido de {p.organizador}</p>}
          {p.telefono && (
            <a href={`tel:${p.telefono}`} className="inline-flex min-h-11 items-center text-[16px] font-semibold text-terracota-700">
              {formatearTelefono(p.telefono)}
            </a>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <Button variant="success" size="lg" disabled={pending} onClick={() => enviar("confirmar", p.tipo === "reserva" ? "Reserva confirmada" : "Pago confirmado")}>
            {p.tipo === "reserva" ? "Sí, confirmar reserva" : "Sí, me llegó"}
          </Button>
          <Button variant="outline" size="lg" disabled={pending} onClick={() => setRechazando(true)} className="border-terracota-400 text-terracota-800">
            No, rechazar
          </Button>
        </div>
      </div>

      <Dialog open={fotoAbierta} onOpenChange={setFotoAbierta}>
        <DialogContent className="max-w-lg">
          <DialogTitle className="sr-only">Comprobante de {p.nombre}</DialogTitle>
          {p.comprobanteUrlFirmada && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.comprobanteUrlFirmada} alt="Comprobante de pago SINPE a tamaño completo" className="w-full rounded-[20px] object-contain" />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={rechazando}
        onOpenChange={setRechazando}
        titulo="¿Por qué lo rechazás?"
        descripcion={
          p.tipo === "reserva"
            ? "El jugador lo va a leer y la hora queda libre."
            : `${p.nombre} lo va a leer y puede mandar el pago otra vez.`
        }
        textoConfirmar="Rechazar"
        textoCancelar="Volver"
        cargando={enviando}
        onConfirmar={rechazar}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="motivo-rechazo">Motivo</Label>
          <Textarea
            id="motivo-rechazo"
            value={motivo}
            onChange={(e) => {
              setMotivo(e.target.value);
              setError(null);
            }}
            placeholder="Ej. no me llegó la plata"
            rows={3}
          />
          {error && <p role="alert" className="text-[15px] text-terracota-800">{error}</p>}
        </div>
      </ConfirmDialog>
    </article>
  );
}
