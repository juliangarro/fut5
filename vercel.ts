// Configuración de Vercel (reemplaza a vercel.json para poder elegir la
// región según el entorno al momento del build).
//
// Las funciones tienen que correr cerca de su base de datos: cada consulta
// en serie cruza la distancia entre las dos.
// - Production: base "fut5" en us-east-1 -> iad1 (Virginia), igual que antes.
// - Preview (staging): base "fut5-staging" en us-west-2 -> pdx1 (Oregón).
// Cualquier otro caso cae en iad1, así producción nunca cambia de región por
// un valor faltante. Ver DECISIONS.md "Región de las funciones por entorno".
export const config = {
  buildCommand: `echo "vercel.ts vio VERCEL_ENV=${process.env.VERCEL_ENV ?? "-"} VERCEL_TARGET_ENV=${process.env.VERCEL_TARGET_ENV ?? "-"} REF=${process.env.VERCEL_GIT_COMMIT_REF ?? "-"} VERCEL=${process.env.VERCEL ?? "-"}" && next build`,
  regions: process.env.VERCEL_ENV === "preview" ? ["pdx1"] : ["iad1"],
  crons: [
    { path: "/api/cron/expirar-reservas", schedule: "0 9 * * *" },
    { path: "/api/cron/vencer-suscripciones", schedule: "30 9 * * *" },
    { path: "/api/cron/generar-horarios", schedule: "0 10 * * *" },
  ],
};
