import type { NextConfig } from "next";
import path from "node:path";
import { elegirLlave } from "./lib/supabase/llaves";
import { encabezadosDeSeguridad } from "./lib/seguridad/encabezados";

// La llave anon de staging vive en Vercel como NEXT_staging_SUPABASE_ANON_KEY,
// que Next no expone al navegador por no empezar con NEXT_PUBLIC_. Acá se elige
// la llave del mismo proyecto que NEXT_PUBLIC_SUPABASE_URL y se publica con el
// nombre que usa el código. `env` de next.config tiene prioridad sobre las
// variables NEXT_PUBLIC_ (node_modules/next/dist/build/define-env.js).
const anonKey = elegirLlave(process.env.NEXT_PUBLIC_SUPABASE_URL, [
  process.env.NEXT_staging_SUPABASE_ANON_KEY,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
]);

const nextConfig: NextConfig = {
  ...(anonKey ? { env: { NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey } } : {}),
  // Downloads/ (el padre de este proyecto) está lleno de archivos ajenos;
  // fijar la raíz evita que Turbopack intente inferirla subiendo directorios.
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Los tests E2E (Playwright, ver playwright.config.ts) corren next dev en
  // 127.0.0.1 en vez de localhost. Sin esto, Next bloquea el WebSocket de
  // HMR por cross-origin y el cliente de Turbopack reintenta con reloads
  // completos de página — lo que resetea cualquier estado de componente
  // (ej. la pestaña de día seleccionada en SlotPicker) justo después de
  // interactuar con él, haciendo que los tests fallen de forma confusa.
  allowedDevOrigins: ["127.0.0.1"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: encabezadosDeSeguridad({
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
          desarrollo: process.env.NODE_ENV === "development",
          preview: process.env.VERCEL_ENV === "preview",
        }),
      },
    ];
  },
};

export default nextConfig;
