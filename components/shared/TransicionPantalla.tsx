"use client";

import { ViewTransition } from "react";
import { usePathname } from "next/navigation";

// Cada tipo de lib/transiciones.ts tiene su clase en app/globals.css. Una
// navegación sin tipo (atrás del navegador, redirect de una server action)
// funde, que no promete dirección.
const ANIMACION = {
  "nav-adelante": "nav-adelante",
  "nav-atras": "nav-atras",
  "nav-lateral": "nav-lateral",
  "nav-hoja": "nav-hoja",
  default: "nav-lateral",
};

/**
 * Anima el paso entre pantallas con la View Transitions API del navegador.
 * Al cambiar la clave, React trata la pantalla vieja como salida y la nueva
 * como entrada. `seccion` (layout raíz) cambia solo al pasar entre login,
 * jugador y dueño; `ruta` (layouts de jugador y dueño) cambia en cada
 * pantalla. Un router.refresh() o un cambio de ?query no anima (update y
 * default en "none"). Donde el navegador no soporta la API, no anima y la
 * app funciona igual.
 */
export function TransicionPantalla({ por, children }: { por: "seccion" | "ruta"; children: React.ReactNode }) {
  const pathname = usePathname();
  const clave = por === "seccion" ? (pathname.split("/")[1] ?? "") : pathname;
  return (
    <ViewTransition key={clave} enter={ANIMACION} exit={ANIMACION} update="none" default="none">
      {children}
    </ViewTransition>
  );
}
