# pantallas-dueno · Pantallas del dueño para "un señor que quiere un proceso simple"

L1 (21 dic, Julián): "pensando como el dueño de las canchas tengo la siguiente retroalimentación: la columna central está muy cargada de texto, situandome como un señor que quiere un poceso simple, se me hace que está muy cargada. El area de la derecha, ahora como está permite hacer un scroll profundo, y sigue y sigue."
L2 (21 dic, Julián): "B. Lo mismo, pero en todas las pantallas del dueño."
L3 (22 dic, Julián): aprobó "A. Construirla completa": "Horarios y Reservas se unen en Agenda, el menú baja de 10 a 5 opciones, y la construyo por partes en staging."

Bocetos aprobados: https://claude.ai/artifact/VHBz6PTtWVA7g4VZJ1n5Py (privado).
Medición de partida en staging (1512×772): Horarios de El Sol Norte, 450 palabras, 7157 px de alto y 134 controles.

## Specs
- **S1** "Horarios y Reservas se unen en Agenda": un día y una cancha a la vez; al tocar una hora se anota una reserva, se bloquea o se cambia el precio; en un partido ya jugado se marca si llegó.
- **S2** "el menú baja de 10 a 5 opciones": Inicio, Pagos, Agenda, Canchas, Más; en el teléfono, 4 (Canchas entra por Más).
- **S3** "muy cargada de texto": el horario semanal vive en la ficha de la cancha, como renglones; el formulario solo aparece al tocar "Agregar horario". Los datos de la cancha se editan por renglón.
- **S4** Inicio: pagos por revisar y quién juega hoy. Pagos: una pregunta ("¿Te llegaron?") y dos botones; el motivo se pide al rechazar.
- **S5** Estadísticas: 4 datos y el detalle a un toque. Avisos: los pagos ya resueltos dicen "Ya revisado".
- **S6** Nada de SPEC.md se pierde; Insights Pro queda igual hasta D3. Sin migraciones.

## Tasks
| ID | S | Ruta | Estado |
|---|---|---|---|
| T1 | S1 | `app/admin/agenda`, `components/admin/AgendaDia.tsx`, `lib/admin/agendaDia.ts` | hecho |
| T2 | S2 | `SidebarAdmin`, `app/admin/layout.tsx`, `app/admin/mas`, `lib/navegacion.ts` | hecho |
| T3 | S3 | `app/admin/canchas/[canchaId]/(ficha)`, `.../editar/[seccion]`, `ReglasHorario` | hecho |
| T4 | S4 | `app/admin/(panel)`, `ColaPagos` | hecho |
| T5 | S5 | `app/admin/insights`, `app/admin/avisos`, `lib/admin/avisosDueno.ts` | hecho |
| T6 | S1–S6 | recorrido en staging, teléfono y escritorio, dueño y jugador | hecho |

## Direcciones que cambian
Las viejas siguen andando y llevan a la nueva: `/admin/horarios` y `/admin/canchas/<id>/slots/nueva` → `/admin/agenda`; `/admin/reservas/nueva` → `/admin/agenda`; `/admin/canchas/<id>/info` → `/admin/canchas/<id>`. `/admin/validaciones` no cambia (la usan los avisos guardados), solo se llama "Pagos".

## Log
- 22 dic · T1–T3 construidas y recorridas en local (390 y 1366 px): anotar con nombre XSS, cancelar, bloquear y deshacer, precio, hora que se cruza, fecha lejana, día pasado, dirección inválida, horario semanal, SINPE inválido. Sin errores de consola. Agenda en teléfono: 41 palabras y 13 controles.
- 22 dic · T1–T3 en feat (PR 25): QA automática 146 pantallas, 0 hallazgos; recorrido del dueño 0 hallazgos.
- 22 dic · T4–T5 en local (320 a 1366 px): rechazar sin motivo, confirmar, aporte grupal, monto de millones, aviso viejo y nuevo. Error encontrado y arreglado: el contador de pagos no sumaba los aportes de cobros grupales.
- 22 dic · T4–T5 en feat (PR 26): QA automática 146 pantallas, 0 hallazgos; recorrido de visitante, jugadora y dueño 0 hallazgos.
- 22 dic · T6 sin hacer: el primer recorrido contra staging real desde GitHub no pasó de la puerta de acceso de Vercel. Falta el secreto `VERCEL_BYPASS` o un Chrome con sesión.
- 22 dic · T6, dueño en staging real (Chrome, escritorio 1512 px y ancho de teléfono 375 px): anotar con nombre XSS, cancelar, bloquear y deshacer, precio, horario semanal, SINPE inválido y las 12 pantallas. Sin errores de consola ni desbordes. Agenda: 48 palabras y una pantalla en teléfono (antes 450 palabras y 7157 px). Error encontrado y arreglado: los avisos viejos decían "Revisalo antes de que venza", y un comprobante no vence.
- 22 dic · T6, pago de punta a punta en staging real: Ana paga, el dueño lo abre desde el aviso, no puede rechazar sin motivo, rechaza con texto XSS, Ana lee el motivo tal cual y la hora queda libre. Error encontrado y arreglado: al resolver el último pago, el menú seguía mostrando "1" cerca de un segundo.
