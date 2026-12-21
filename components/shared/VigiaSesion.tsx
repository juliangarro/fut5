"use client";

import { useEffect } from "react";

const CANAL = "dale-cancha-sesion";

/** Avisa a las otras pestañas de este navegador que la sesión se cerró. */
export function avisarSesionCerrada() {
  try {
    const canal = new BroadcastChannel(CANAL);
    canal.postMessage("cerrada");
    canal.close();
  } catch {
    // Navegadores sin BroadcastChannel: las otras pestañas salen en su próxima navegación.
  }
}

/**
 * Va en los layouts privados (jugador y dueño):
 * - si en otra pestaña se cerró la sesión, esta también vuelve a /login,
 * - si el navegador muestra esta pantalla desde su memoria al tocar Atrás
 *   (bfcache), se recarga para que el servidor decida si todavía hay sesión.
 */
export function VigiaSesion() {
  useEffect(() => {
    let canal: BroadcastChannel | null = null;
    try {
      canal = new BroadcastChannel(CANAL);
      canal.onmessage = (e) => {
        if (e.data === "cerrada") window.location.replace("/login?sesion=cerrada");
      };
    } catch {
      canal = null;
    }
    const alMostrar = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", alMostrar);
    return () => {
      canal?.close();
      window.removeEventListener("pageshow", alMostrar);
    };
  }, []);
  return null;
}
