import type { MetadataRoute } from "next";

// App instalable (odd/tasks/fase-1-2.md S11). En iPhone, las notificaciones
// push solo funcionan si la persona agrega la app a la pantalla de inicio.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dale Cancha",
    short_name: "Dale Cancha",
    description: "Reservá canchas de fútbol 5 en Costa Rica y pagá por SINPE Móvil.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5ead8",
    theme_color: "#f5ead8",
    lang: "es-CR",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
