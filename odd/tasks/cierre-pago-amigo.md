# cierre-pago-amigo · Qué ve el amigo después de pagar por el link

L1 (25 dic, Julián): "uno de los jugadores termina de pagar, no hay ningún botón para volver". Eligió B: "Planeemos la implementación de B y dejemos la opción C como algo que se podría discutir con stakeholders."

## Specs
- **S1** Al enviar la captura, un cierre claro: ya envió su parte, no tiene que hacer nada más, y cancha, día y hora.
- **S2** Siempre hay una salida: "Ir a Dale Cancha" con sesión, "Conocer Dale Cancha" sin ella.
- **S3** Pagar por otra persona es secundario y se puede volver sin perder el pago propio.
- **S4** El link sigue sirviendo después: estado del pago (con el motivo si lo rechazaron) y del partido.
- **S5** Sin migraciones y sin pedir cuenta. No se promete ninguna devolución.

## Para discutir con stakeholders (no construir)
**DECISIÓN · Opción C:** invitar al amigo a crear cuenta justo después de pagar, para que vuelva. Hoy el pago por link no se liga a una cuenta, así que es una función nueva (base de datos y permisos). Falta decidir qué recibe a cambio: ver el partido en Mis reservas, un recordatorio, o reservar de nuevo con el mismo grupo.

## Tasks
| ID | S | Ruta | Estado |
|---|---|---|---|
| T1 | S1–S4 | `components/pago/CierreAporte.tsx`, `PaginaAporte.tsx`, `app/pago/[token]/page.tsx` | hecho |
| T2 | S1–S4 | pruebas en `components/pago/` | hecho |
| T3 | todos | recorrido en staging: amigo con y sin sesión, Ana y dueño, teléfono y escritorio | hecho |

## Log
- 25 dic · PR 43 (cierre) y PR 44 (recordar todos los pagos del mismo teléfono) en feat.
- 25 dic · T3 en staging real: Ana divide ₡18.000 entre 3; desde un navegador se pagan las tres partes, con sesión y sin ella; el dueño rechaza una con motivo y confirma otra; el amigo lee el motivo, vuelve a sus pagos y manda otra captura; el dueño confirma el resto, la reserva se confirma sola y el link muestra el partido confirmado. Nombre con `<b>` y ñ se ve como texto. Sin desbordes en escritorio ni a 375 px.
- Encontrado en el recorrido: con un pago rechazado, el botón principal del cierre era salir. Ahora es "Enviar otra captura".
- Sin probar: un teléfono físico y, en staging, los cierres de partido cancelado o jugado (solo con respuestas simuladas y pruebas).
