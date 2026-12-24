# reglas-pago-y-reservas · Pago entre varios y límites

L1 (23 dic, Julián), al elegir "Todo, con pago entre varios": "Corrijo altos y medios en staging, con tope de 3 reservas sin confirmar por persona. Producción no se toca."

## Specs
- **S1** El pago entre varios llega siempre al monto exacto y confirma la reserva sola.
- **S2** Con pagos de por medio, la reserva no vence ni se cancela desde la app.
- **S3** Tope de 3 reservas sin confirmar por persona.
- **S4** El dueño ve de sus jugadores el nombre y, si pagaron, el teléfono.
- **S5** El límite de intentos de entrada puede contar por persona.
- Fuera: `DECISIÓN` qué pasa con la plata si el grupo no completa el monto (es parte de la regla de cancelación, abierta).

## Tasks
| ID | S | Ruta | Estado |
|---|---|---|---|
| T1 | S1–S4 | `supabase/migrations/00000000000031_*`, `supabase/tests/` | hecho |
| T2 | S1, S2 | `app/api/pago/**`, `app/api/aportes/**`, `PaginaAporte.tsx`, `CobroGrupal.tsx`, `ReservaEstado.tsx` | hecho |
| T3 | S3 | `app/futbolero/canchas/actions.ts` | hecho |
| T4 | S4 | `lib/admin/`, `lib/insights.ts`, `app/admin/validaciones`, `app/api/insights/exportar` | hecho |
| T5 | S5 | `lib/supabase/server.ts`, `app/login`, `app/register` | hecho, apagado hasta configurar la llave |
| T6 | todos | recorrido en staging, teléfono y escritorio, jugadora, invitado y dueño | hecho |

## Log
- 24 dic · T1–T5: pruebas de base de datos, unitarias, tipos y lint en verde.
- 24 dic · PR 36 en feat y migración 31 en staging (idéntica a la del repo, comparada función por función).
- 24 dic · T6 en staging real: Ana llega al tope de 3; divide ₡20.000 entre 3 (₡6.667, ₡6.667 y ₡6.666); los invitados pagan sin cuenta, recargan y siguen donde estaban; un cuarto pago que llegó de más le aparece al dueño, que lo rechaza; con el tercero la reserva se confirma sola y a Ana le llega el aviso. Nombres con `<b>`, tildes y comillas se ven como texto. Pago individual con captura, bien.
- Encontrado y arreglado en el recorrido (PR 38, 39 y 40): al llegar al tope el botón ofrecía "Ver otras horas"; el enlace de pago ocupaba todo el ancho en escritorio y su botón se salía o se cortaba en el teléfono; el motivo del rechazo no se le mostraba al invitado; "Cerrar sesión" fallaba en una pestaña abierta desde antes de un despliegue.
- 23 dic, 9:47 p.m. · T6 en ancho de teléfono (375 px) en staging: tope, pago individual, pago dividido, enlace del invitado, aviso de que no se puede cancelar, cola de pagos del dueño y rechazo con motivo. Sin desbordes. "Cerrar sesión" cierra aunque el servidor no reconozca la acción (respuesta 409 simulada en el navegador). Datos de prueba cancelados.
- Sin probar: el límite de intentos por persona (falta la llave) y elegir la captura en un teléfono físico.
