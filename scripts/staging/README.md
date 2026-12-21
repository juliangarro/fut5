# Ambiente de pruebas (staging)

Un proyecto de Supabase **aparte**, sin datos reales, conectado solo al preview de Vercel de la rama `feat/fase-1-2-autonomo`. Producción no se toca.

Lleva unos 15 minutos y se hace una sola vez.

## 1. Supabase: proyecto nuevo

1. En supabase.com, **New project**: nombre `fut5-staging`, región `East US (North Virginia)`, plan Free. La contraseña de la base no hace falta compartirla.
2. **SQL Editor → New query**: pegá todo `scripts/staging/schema.sql` y tocá **Run**. Tiene que terminar sin errores.
3. Otra query nueva: pegá `scripts/staging/seed.sql` y tocá **Run**. La última fila dice `seed ok`.
4. En **Authentication**:
   - **Sign In / Providers → Email**: apagá **Confirm email**. En staging no hay SMTP, así que el registro entra directo.
   - **URL Configuration**:
     - Site URL: `https://fut5-git-feat-fase-1-2-autonomo-juliangarro26-4741s-projects.vercel.app`
     - Redirect URLs: agregá `https://*-juliangarro26-4741s-projects.vercel.app/**`
5. En **Project Settings → API Keys** copiá la `URL`, la `anon` key y la `service_role` key. La service_role **no** se pega en el chat.

## 2. Vercel: variables solo para esta rama

En vercel.com, proyecto `fut5` → **Settings → Environment Variables**. Creá cada variable con **Environment: Preview** y **Git Branch: `feat/fase-1-2-autonomo`**:

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | la URL de fut5-staging |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | la anon key de fut5-staging |
| `SUPABASE_SERVICE_ROLE_KEY` | la service_role key de fut5-staging |
| `CRON_SECRET` | cualquier texto largo |
| `NEXT_PUBLIC_SITE_URL` | `https://fut5-git-feat-fase-1-2-autonomo-juliangarro26-4741s-projects.vercel.app` |

Las variables con rama pisan a las de Preview en general, así que este preview ya no puede tocar la base de producción.

Opcional, para probar push: generá las llaves con `npx web-push generate-vapid-keys` y cargá `NEXT_PUBLIC_VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` de la misma forma.

## 3. Volver a desplegar y compartir

1. **Deployments** → último deployment de `feat/fase-1-2-autonomo` → **Redeploy**.
2. En ese deployment, **Share** → copiá el enlace para compartir. Con ese enlace puedo abrir el preview sin tu sesión de Vercel. Es un enlace de visita, no una llave.
3. Pasame ese enlace y la URL del proyecto de staging (la URL, no las llaves). Después corro el plan de pruebas funcionales de `odd/tasks/fase-1-2.md`, de punta a punta.

## Cuentas de prueba

Todas usan la contraseña `Staging-2026!`.

| Correo | Rol | Qué tiene |
|---|---|---|
| `dueno@staging.test` | dueño | 2 canchas (Heredia, San José), horario semanal, 1 reserva manual |
| `ana@staging.test` | jugadora | capitana de "Los Pibes", amiga de Beto, 1 partido jugado sin reseña |
| `beto@staging.test` | jugador | miembro de "Los Pibes", 2 partidos jugados |
| `caro@staging.test` | jugadora | le mandó una solicitud de amistad a Ana |

Para volver a cargar datos, se corre `seed.sql` de nuevo: no duplica. Si cambian las migraciones, se regenera `schema.sql` con `scripts/staging/build.sh`. En un proyecto que ya existe, se aplica solo la migración nueva.
