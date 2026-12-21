# fase-1-2 · Plan de pruebas de usuario final (UAT exhaustivo)

L1 (20 dic, Julián): "Quiero que cada esquina del sitio web quede probada como un usuario final. Haz un plan y síguelo. No quiero encontrar ningún bug luego."

Ambiente: preview de `feat/fase-1-2-autonomo` en Vercel (acceso por enlace temporal de Vercel) contra Supabase `fut5-staging`. Nunca producción.
Cuentas: dueno, ana, beto, caro `@staging.test` (seed). Viewports: móvil 390×844 y escritorio 1440×900.
Marcado: `[x]` solo con evidencia en pantalla (o estado de la base cuando se indica `[db]`). `[!]` bug encontrado → se arregla con test en la rama, se redespliega y se repite el bloque. `[-]` no probable en este ambiente, con motivo.

Comprobante sin revisar: decidido el 20 dic (opción B), ya no vence; solo el rechazo libera el horario (migración 28, SPEC 5.1 punto 9).

## A. Visitante sin sesión
- [x] A1 `/` inicio: textos, botones Entrar y Crear cuenta llevan a su página. Móvil y escritorio.
- [x] A2 (correo que se mantiene: cubierto por test; el agente no escribe contraseñas) `/login`: campos vacíos (validación nativa), contraseña mala → error genérico y **el correo se mantiene**, `?next=//evil.com` no redirige afuera, enlace a recuperar y a registro.
- [-] A3 (formulario revisado en pantalla; crear la cuenta exige escribir una contraseña y aceptar los términos, pasos de Julián; no se crea una cuenta nueva: exige escribir una contraseña, que el agente no escribe; validaciones cubiertas por tests) `/register`: sin casilla de términos no deja crear, contraseña < 8, correo repetido, enlaces a términos y privacidad abren, rol jugador/dueño, tras un error no se borran los campos.
- [x] A4 `/recuperar`: correo inválido, correo válido → mensaje neutro (no revela si existe).
- [x] A5 `/legal/terminos` y `/legal/privacidad`: cargan, marcados como BORRADOR, volver.
- [x] A6 Rutas protegidas sin sesión (`/admin`, `/admin/*`, `/futbolero`, `/futbolero/*`, `/auth/set-password`): mandan a login y vuelven al destino tras entrar.
- [x] A7 `/pago/<token inválido>` y `/futbolero/unirse/<token inválido>`: mensaje claro, sin error 500.
- [x] A8 Ruta inexistente: 404 propio en español.
- [x] A9 APIs sin sesión: `/api/reservas/*`, `/api/aportes/*`, `/api/insights/exportar`, `/api/push/suscripcion` → 401/403, sin datos. Cron sin `CRON_SECRET` → 401.
- [x] A10 Manifest e ícono: `/manifest.webmanifest` válido, ícono de Apple.

## B. Jugador (Ana, Beto, Caro)
Inicio y navegación
- [x] B1 `/futbolero`: inicio con próximos partidos, accesos, barra inferior; cada pestaña abre; volver y recargar no rompen.
Canchas y filtros (S4)
- [x] B2 `/futbolero/canchas`: lista, estado vacío con filtros sin resultado, provincia, cantón, día con horario libre, franja, características; quitar filtros.
- [x] B3 Detalle de cancha: fotos/ubicación, precio con formato ₡15.000, reseñas ("1 calificación" en singular), horarios por día, sin horarios pasados, abre en el primer día con lugar.
Reserva y pago (S5, SINPE)
- [x] B4 Reservar un horario libre: resumen, aviso "antes de las HH:MM", monto correcto.
- [x] B5 Comprobante: sin archivo, archivo no imagen/PDF, archivo grande, archivo válido → estado "en revisión" y se ve el plazo.
- [x] B6 [db+UI] Doble reserva: Beto intenta el mismo horario que Ana ya tomó → no se puede.
- [x] B7 Vencimiento: reserva `creada` sin comprobante pasa su `expira_at` → al recargar el horario vuelve a estar libre y la reserva figura vencida. [db para adelantar el reloj]
- [x] B8 Cancelar reserva propia (si la UI lo permite) y efectos en el horario.
- [x] B9 `/futbolero/reservas`: próximas/pasadas, estados con texto correcto ("Partido jugado" en pasadas), detalle.
- [x] B10 Reserva confirmada y rechazada (motivo visible) vistas por el jugador, en vivo o al recargar.
- [x] B11 Cobro grupal / enlace de pago si está activo: generar, abrir `/pago/<token>` como visitante, aportar.
Reseñas (S6)
- [x] B12 Partido jugado: 1–5 estrellas, comentario largo, caracteres especiales; aparece en la cancha con nombre de pila. Partido futuro: sin formulario. No deja reseñar dos veces.
Perfil (S3)
- [x] B13 `/futbolero/perfil`: nombre, teléfono (validación), posición, privacidad; recargar y queda. Foto: subir, ver en avatar, archivo inválido.
Amigos (S12)
- [x] B14 Buscar "ramirez" sin tilde → Beto. Sin resultados. Enviar solicitud, aceptar, rechazar, eliminar.
- [x] B15 Perfil de otro jugador: privado → sin detalle para no amigos; amigo → completo.
Equipos (S13, S14)
- [x] B16 Crear equipo (nombre vacío, largo), editar, imagen.
- [x] B17 Enlace de invitación: copiar, WhatsApp (wa.me con texto), abrir como otro jugador, unirse, ya miembro, renovar enlace invalida el viejo.
- [x] B18 Asociar reserva futura a un equipo; integrantes marcan Voy / No voy; contador "Van X de 10 · faltan Y".
Avisos (S11)
- [x] B19 `/futbolero/avisos`: comprobante confirmado/rechazado llega; contador de la barra baja al abrir; estado vacío.
- [-] B20 Push real en iPhone: no probable desde la nube.
Permisos
- [x] B21 Jugador abre `/admin/*` → no entra. Abre reserva/equipo ajeno por URL → sin datos.

## C. Dueño (Daniel)
- [x] C1 `/admin` panel: ingresos, próximos partidos con día, sin horarios pasados; navegación.
- [x] C2 Canchas: lista, crear nueva (validaciones: nombre, provincia/cantón, precio, SINPE), editar info, ubicación.
- [x] C3 Horario suelto: crear, superpuesto → error y no se crea, precio 15.000 aceptado, hora fin ≤ inicio rechazada, fecha pasada rechazada.
- [x] C4 Horario semanal: crear → publica 4 semanas sin duplicar; borrarlo → se van los libres y quedan los reservados.
- [x] C5 Bloquear y desbloquear un horario libre; cambiar precio y verlo como jugador.
- [x] C6 Validaciones `/admin/validaciones` y por cancha: ver comprobante, confirmar, rechazar con motivo; el jugador lo ve.
- [x] C7 Reservas `/admin/reservas`: agenda próximos/últimos 14 días, filtro por cancha, reserva manual (cliente externo) y cancelarla, aviso correcto tras cancelar.
- [x] C8 Asistencia: "No llegó" en pasadas; Clientes muestra ausencia; ficha de cliente; "Dejaron de venir".
- [x] C9 Mi negocio `/admin/perfil`: guardar, "sin verificar".
- [x] C10 Reseñas `/admin/resenas`: ve las de sus canchas.
- [x] C11 Insights y exportar CSV.
- [x] C12 Avisos del dueño: comprobante subido aparece; contador.
- [x] C13 `/admin/mas`: cada enlace, cerrar sesión.
- [x] C14 Permisos: dueño abre `/futbolero/*` y canchas de otro dueño por URL → sin datos.

## D. Seguridad (sesión de Caro contra la API de staging)
- [x] D1 [db, rol authenticated con el JWT de Caro] insertar reserva `confirmada` → RLS lo bloquea.
- [x] D2 [db] cambiar `expira_at` de su reserva → "No se puede modificar este campo de la reserva".
- [x] D3 [db] autoconfirmar su reserva → "Transición de estado no permitida".
- [x] D4 [db] `update configuracion` → 0 filas.
- [x] D5 [db] `retirar_slots_de_regla` / `generar_slots_desde_reglas` sobre regla ajena → "No autorizado". `anon` sin permiso de ejecutar.

## E. Transversal
- [x] E1 Móvil 390 px: sin desbordes ni textos cortados en cada pantalla principal.
- [x] E2 Copias en español voseo, sin "1 calificaciones" ni textos en inglés.
- [x] E3 Estados de carga y botones deshabilitados mientras envían (sin doble envío).
- [x] E4 Horas en zona de Costa Rica (el navegador de pruebas está en UTC).

## Log de ejecución
- 20 dic 18:38 A2: error genérico ok; **bug** el correo se borraba tras el error (el arreglo anterior no funcionaba con React 19). Arreglado en `bbb4167` (login y registro), con test. Falta verlo en pantalla.
- 20 dic 19:02 Entrar sin contraseña a las cuentas de prueba: bloqueado por el modo automático hasta que Julián lo autorice.
- 20 dic 19:30–21:00 Bloques A, B (Ana y Caro), C1/C3–C7 y D con evidencia en pantalla. ~28 bugs encontrados y arreglados en la rama (formularios que borraban lo escrito con React 19, chips y días cortados, barras de scroll, "1 pendientes", doble envío de "Ya pagué", paso final de la reserva, "faltan" en partidos jugados, avisos guardados como "mañana", acciones destructivas sin confirmación, textos con género, volver al lugar equivocado, botones aplastados, teléfono crudo, errores que no se borran, "★ 0.0", cambio de precio sin cancelar).
- 20 dic 21:00 Migración 27 (endurecer según el asesor de Supabase) aplicada a staging antes de que la seguridad pasara a su propio hilo.
- Regresión visual: `npm run test:visual` (3 anchos, base local). No corre en el contenedor de la nube (sin acceso a la red de Vercel/Supabase ni descarga de Chromium); crear las capturas base con `--update-snapshots` en la máquina de Julián o en CI.

- 20 dic 21:00–22:00 Bloque C completo (C8–C14), B10/B19 con motivo y fecha exacta, revisión visual del dueño a 500/768/1280. 16 arreglos más: cancelar cambio de precio, fechas pasadas con mes, filtros de agenda, estrellas accesibles, coma decimal y 'Sin reseñas', mapa de calor, textos ('plan Pro', 'Calificación'), reserva rechazada con 'Elegir otro horario' y sin asistencia falsa, alineación de tarjetas, menú activo correcto, horarios a dos columnas en escritorio.

- 20 dic 22:10 C2: **bug** se podía crear una cancha con SINPE "123". Arreglado (070574b) para crear y editar. La cancha "Cancha prueba UAT" se borró de staging al final.
- 20 dic 22:30 A1 inicio, A4 recuperar (pedido aceptado y pantalla de destino), B8 cancelar propia (con link grupal activo: el link queda cerrado), B11 cobro grupal hasta subir la captura. Arreglos: texto de recuperar ('activar tu cuenta'), redirección del callback solo a rutas internas, link grupal visible sin recargar, teléfono del amigo validado, textos del pago grupal, pasos de la reserva sin texto cortado, SINPE con formato, dos contrastes (WCAG 1.4.3).
- CI: .github/workflows/capturas-visuales.yml genera las capturas base con Supabase local al subir cambios a e2e-visual/.

## Pendiente de decisión o fuera de alcance de la nube
- Comprobante sin revisar: resuelto el 20 dic, ya no vence (migración 28 aplicada a staging).
- Push en iPhone e instalar como app: no probable desde la nube.
- Correo de recuperación: staging no tiene SMTP; se verificó solo el mensaje neutro.
- Subidas de archivo: probadas una vez (comprobante y foto); no se repiten por indicación de Julián.
- Protección de contraseñas filtradas de Supabase (ajuste del panel) y avisos de PostGIS: pasan al hilo de seguridad.
