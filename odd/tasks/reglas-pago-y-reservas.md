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
| T6 | todos | recorrido en staging, teléfono y escritorio, jugadora, invitado y dueño | pendiente |

## Log
- 24 dic · T1–T5: pruebas de base de datos, unitarias, tipos y lint en verde.
