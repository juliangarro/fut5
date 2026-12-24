# pantallas-jugador · Buscar, apartar y pagar sin vueltas

L1 (22 dic, Julián): "las pruebas de usabilidad también revisaron el flujo de usuario?" Pidió el mismo análisis para el jugador, con bocetos antes de tocar código.
L2 (22 dic, Julián): "Sigue adelante", sobre la opción "A. Construirla completa": "Hago en staging buscar, apartar y pagar como en los bocetos. La hora queda retenida 30 minutos antes de pagar."

Bocetos: https://claude.ai/artifact/MGcKY2Z2GFBigBqgTeAv45 (privado).
Partida: 9 toques de Buscar a comprobante enviado, 18 controles antes de la primera cancha, número y monto repartidos en tres pantallas.

## Specs
- **S1** La hora se aparta antes de pagar y queda retenida 30 minutos. Si otra persona la ganó, se dice sin haber pagado nada.
- **S2** Buscar muestra las horas libres en cada tarjeta. Día y franja a la vista; el resto en Filtros. Volver atrás conserva la búsqueda.
- **S3** La cancha abre en el día elegido.
- **S4** Una sola pantalla de pago: número y monto con Copiar, y la captura.
- **S5** La captura se elige de la galería, se ve antes de enviarla y se puede cambiar. Sin red se puede reintentar.
- **S6** Sin migraciones. Fuera: cancelar cuando ya se pagó, D1 a D8, y ver canchas sin cuenta.

## Tasks
| ID | S | Ruta | Estado |
|---|---|---|---|
| T1 | S1 | `app/futbolero/canchas/actions.ts`, `HojaApartar.tsx` | hecho |
| T2 | S2 | `ListaCanchas.tsx`, `lib/buscar.ts` | hecho |
| T3 | S3 | `[canchaId]/(detalle)`, `HorasDeCancha.tsx` | hecho |
| T4 | S4 | `PagarReserva.tsx`, `PagoEnviado.tsx`, `ReservaEstado.tsx` | hecho |
| T5 | S5 | `ComprobanteUploader.tsx`, `PaginaAporte.tsx` | hecho |
| T6 | S1–S5 | recorrido en staging, teléfono y escritorio, jugadora y dueño | pendiente |

## Log
- 22 dic · T1–T5 en local (375, 390 y 1440 px, Ana y Beto): buscar, filtros, atrás, doble toque, dos personas por la misma hora, copiar, dividir, cancelar, archivo que no es imagen, sin red, enviar, recargar y vencer con la pantalla abierta. Sin desbordes ni errores de consola. Errores encontrados y arreglados: "Esa hora ya empezó" cuando en realidad otra persona la había tomado; la flecha de la cancha perdía la búsqueda; la foto de la cancha no cargaba en la reserva; un PDF se mostraba como vista previa rota.
