"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Estado = "cargando" | "no_soportado" | "ios_instalar" | "bloqueado" | "activo" | "inactivo" | "sin_configurar";

function base64AUint8(base64: string) {
  const relleno = "=".repeat((4 - (base64.length % 4)) % 4);
  const b = atob((base64 + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

/**
 * Activa los avisos push en este navegador (odd/tasks/fase-1-2.md S11).
 * En iPhone solo funciona con la app agregada a la pantalla de inicio
 * (iOS 16.4+): ahí se explica cómo, en vez de un botón que no haría nada.
 */
export function ActivarAvisos() {
  const [estado, setEstado] = useState<Estado>("cargando");
  const clave = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    (async () => {
      if (!clave) return setEstado("sin_configurar");
      const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const instalada = window.matchMedia("(display-mode: standalone)").matches;
      if (esIOS && !instalada) return setEstado("ios_instalar");
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setEstado("no_soportado");
      if (Notification.permission === "denied") return setEstado("bloqueado");
      const reg = await navigator.serviceWorker.ready;
      setEstado((await reg.pushManager.getSubscription()) ? "activo" : "inactivo");
    })().catch(() => setEstado("no_soportado"));
  }, [clave]);

  async function activar() {
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") return setEstado("bloqueado");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64AUint8(clave!) });
      const res = await fetch("/api/push/suscripcion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) throw new Error();
      setEstado("activo");
      toast.success("Listo: te vamos a avisar en este dispositivo.");
    } catch {
      toast.error("No se pudieron activar los avisos en este dispositivo.");
    }
  }

  async function desactivar() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/suscripcion", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setEstado("inactivo");
  }

  if (estado === "cargando" || estado === "sin_configurar") return null;

  return (
    <div className="flex flex-col gap-2 rounded-card bg-card px-5 py-4">
      <div className="flex items-center gap-2">
        <BellRing className="size-5 text-terracota-700" />
        <h2 className="text-[17px] font-bold">Avisos en este dispositivo</h2>
      </div>
      {estado === "ios_instalar" && (
        <p className="text-[15px] text-neutral-800">
          En iPhone, primero agregá Dale Cancha a la pantalla de inicio: tocá Compartir y después “Agregar a inicio”.
          Abrila desde ese ícono y volvé acá para activar los avisos.
        </p>
      )}
      {estado === "no_soportado" && <p className="text-[15px] text-neutral-800">Este navegador no admite avisos. Los vas a ver igual dentro de la app.</p>}
      {estado === "bloqueado" && (
        <p className="text-[15px] text-neutral-800">Bloqueaste los avisos para este sitio. Podés habilitarlos en los ajustes del navegador.</p>
      )}
      {estado === "inactivo" && (
        <Button onClick={activar} size="lg">
          Activar avisos
        </Button>
      )}
      {estado === "activo" && (
        <Button onClick={desactivar} variant="outline">
          Desactivar avisos en este dispositivo
        </Button>
      )}
    </div>
  );
}
