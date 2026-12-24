# navegacion-usabilidad · Llegar más rápido a cada lugar

L1 (24 dic, Julián): "desde la óptica de los usuarios y sus flujos de trabajo, mejora la experiencia de los usuario. Esto se mide en que tan simple, rapido o intuitivo es llegar a cierto lugar y moverse a través de la aplicación. [...] Los requerimientos y features no se tocan, enfocate en usabilidad"

## Specs
- **S1** "moverse a través de la aplicación": el menú está siempre a la vista y siempre marca dónde estás. Una página que no existe no lo hace desaparecer.
- **S2** "llegar a cierto lugar": lo que se ve se puede tocar, y lleva directo a la cosa, no a la lista donde hay que buscarla.
- **S3** Volver lleva a donde uno estaba: la pestaña de Mis reservas, la reserva desde la que se creó un equipo.
- **S4** "Los requerimientos y features no se tocan": sin migraciones, sin reglas nuevas.

## Recorridos (toques, contados en el código)
| Quién | Para | Antes | Ahora |
|---|---|---|---|
| Jugador, teléfono | ir de un equipo a Mis reservas | 3 | 1 |
| Jugador | enterarse de una solicitud de amistad | había que abrir Amigos | se ve en Perfil desde cualquier pantalla |
| Jugador | crear un equipo desde la reserva y volver a ella | 4 | 1 |
| Jugador | del partido del equipo a su reserva | 2 y buscarla | 1 |
| Dueño | de un partido en Inicio a sus datos o a marcar si llegó | 2, y 3 con otra cancha | 1 |
| Dueño | de una reserva en la lista a su hora | volver, elegir cancha, día y hora | 1 |
| Dueño | de "Revisar pago" en la agenda a ese pago | 2 si hay varios | 1 |

## Tasks
| ID | S | Ruta | Estado |
|---|---|---|---|
| T1 | S1 | `BarraInferior`, `NavBar`, `SidebarAdmin`, `not-found.tsx` de cada sección, títulos de pestaña | hecho |
| T2 | S2 | Inicio, lista de reservas, clientes y agenda del dueño (`?hora=`) | hecho |
| T3 | S2, S3 | Amigos, equipos, avisos y reservas del jugador; ver la contraseña al escribirla | hecho |
| T4 | S1–S4 | recorrido en staging, teléfono y escritorio, los dos roles | hecho |

## Log
- 24 dic · T1–T3 en feat (PR 35): QA automática 146 pantallas, 0 hallazgos.
- 24 dic · T4 en staging real (Chrome, 1400 px y ancho de teléfono 375 px), dueño y Ana: de Inicio, la lista y la ficha de un cliente a la hora abierta; cerrar y volver atrás; historial de reservas; reserva → equipo → reserva; apartar, salir de la pantalla de pago por el menú, volver y cancelar. Sin desbordes. Errores encontrados y arreglados:
  - En el teléfono, "Dejaron de venir" partía el nombre ("Ramír / ez"): la fecha le quitaba el ancho. Ahora va abajo.
  - Una dirección inexistente dentro de la app perdía el menú: Next usaba el 404 de la raíz. Ahora hay `[...resto]` en cada sección.
  - Una reserva cancelada no ofrecía nada más que volver: ahora también "Elegir otra hora", y volver abre Historial.
  - Con la sesión cerrada, el enlace a un pago puntual abría la cola sin ese pago: el paso por Entrar perdía `?reserva=`.
- 24 dic · T4 cerrada: PR 37 en feat y repetido en staging real. Dirección inexistente con menú (dueño y jugadora); Clientes y lista de reservas a 375 px, con el nombre entero y las flechas alineadas; reserva cancelada con "Elegir otra hora" y vuelta a Historial; enlace a un pago con la sesión cerrada, que conserva `?reserva=` al entrar; solicitud de amistad de Beto a Caro: contador en Perfil, un toque a Amigos, y se borra al aceptar.
- Sin probar en staging: crear un equipo nuevo desde una reserva (la app no tiene cómo borrar un equipo; asociar uno existente sí se probó) y un teléfono físico.
