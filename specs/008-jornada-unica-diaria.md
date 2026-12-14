# Spec: Jornada única diaria sin turnos (`008-jornada-unica-diaria`)

## Objetivo

Sustituir los turnos partidos de mañana y tarde (`MANANA` y `TARDE`) por un modelo de jornada única diaria configurable (`10:00–20:30` por defecto), renombrando el dominio, el esquema SQL, la API REST y la interfaz Angular a `Jornada` y habilitando la consulta semanal de disponibilidad y la programación en calendario de hasta 31 días.

## Alcance

### A. Base de datos (Flyway `V5__migrar_turnos_a_jornadas.sql`, sin modificar `V1`–`V4`)
- Consolidar de forma no destructiva los registros existentes en `public.turnos` para garantizar 1 fila por `fecha` antes de imponer la restricción única:
  - Priorizar la fila con `franja = 'MANANA'` (y menor `id`) como fila conservada (`keeper`) por fecha para mantener intactos los IDs referenciados por reservas y tokens QR emitidos.
  - De forma defensiva, si un mismo usuario tuviera dos reservas `ACTIVA` en la misma fecha (mañana y tarde), cancelar la del registro secundario (`estado = 'CANCELADA'`, `cancelada_en = now()`) antes de reasignar `turno_id` hacia `keeper` para respetar el índice único parcial de reserva activa por vecino y jornada.
  - Reasignar el resto de `reservas.turno_id` de filas secundarias a la fila conservada de su fecha.
  - Actualizar cada fila conservada con `hora_inicio = MIN(hora_inicio)`, `hora_fin = MAX(hora_fin)`, `aforo_maximo = GREATEST(MAX(aforo_maximo), SUM(plazas_ocupadas))`, `plazas_ocupadas = SUM(plazas_ocupadas)` y `estado = 'ABIERTO'` si alguna fila de esa fecha estaba abierta (o `'CERRADO'` en caso contrario).
  - Eliminar las filas duplicadas ya consolidadas.
- Eliminar `turnos_fecha_franja_unique`, `turnos_franja_check` y la columna `franja`.
- Renombrar la tabla `turnos` a `jornadas`, renombrando sus restricciones (`jornadas_pkey`, `jornadas_aforo_maximo_check`, `jornadas_horario_check`, `jornadas_plazas_ocupadas_check`, `jornadas_estado_check`), añadiendo `constraint jornadas_fecha_unique unique (fecha)` y manteniendo `row level security` habilitado.
- En `reservas`, renombrar la columna `turno_id` a `jornada_id`, la clave foránea `reservas_turno_id_fkey` a `reservas_jornada_id_fkey` y los índices `reservas_turno_id_idx` y `reservas_vecino_turno_activa_uidx` a `reservas_jornada_id_idx` y `reservas_vecino_jornada_activa_uidx`.

### B. Backend (`es.chapuzonbarrio.*`, 6 capas)
- **Renombrado integral en `model/`, `repository/`, `service/` y `controller/`:**
  - Eliminar `FranjaTurno` y sustituir los artefactos de `Turno` por `Jornada`: `EstadoJornada` (`ABIERTO`, `CERRADO`), `Jornada` (`@Table(name = "jornadas")`, `@Version`), `JornadaResponse`, `CrearJornadaRequest`, `CrearJornadasLoteRequest`, `JornadasLoteResponse`, `AsistentesJornadaResponse`, `JornadaRepository`, `JornadaService`, `JornadaController` y las excepciones `JornadaDuplicadaException`, `JornadaNoEncontradaException`, `ConflictoAforoJornadaException`, `HorarioJornadaInvalidoException`.
  - Actualizar `ActualizarEstadoRequest`, `Reserva` (`jornada_id`), `ReservaRepository` (`existsByUsuarioIdAndJornadaIdAndEstado`, `join fetch r.jornada`, `findAsistentesPorJornadaId`), `CrearReservaVecinoRequest` (`jornadaId`), `CrearVentaTaquillaRequest` (`jornadaId`) y `QrPayload` (`jornadaId`).
  - Actualizar `ReservaResponse` y `ValidacionQrResponse` reemplazando `turnoId` por `jornadaId`, eliminando `franja` y conservando `fecha`, `horaInicio`, `horaFin` y `emailVecino`.
- **Contratos de jornadas (`JornadaController` y `JornadaService`):**
  - `GET /api/jornadas` (`permitAll()`):
    - Con `?fecha=YYYY-MM-DD`: devuelve lista de `0` o `1` `JornadaResponse`.
    - Con `?fechaDesde=YYYY-MM-DD&fechaHasta=YYYY-MM-DD`: valida `fechaHasta >= fechaDesde` y rango máximo de `31` días inclusive (`ChronoUnit.DAYS.between(fechaDesde, fechaHasta) <= 30`), devolviendo `List<JornadaResponse>` ordenada por `fecha ASC` (`200 OK`).
    - Cualquier otra combinación (sin parámetros, rango incompleto o `fecha` junto con `fechaDesde`/`fechaHasta`): rechaza con `400 Bad Request`.
  - `GET /api/jornadas/{id}` (`permitAll()`): devuelve `200 OK` con `JornadaResponse` o `404 Not Found`.
  - `POST /api/taquillero/jornadas` (solo `TAQUILLERO`): recibe `{ fecha, aforoMaximo, horaInicio?, horaFin? }`. Si se omiten ambos horarios, aplica `10:00–20:30`; si llega solo uno o `horaFin <= horaInicio`, responde `400 Bad Request`; si `aforoMaximo <= 0` o `fecha == null`, responde `400 Bad Request`; si ya existe jornada para esa fecha, responde `409 Conflict`; devuelve `201 Created`.
  - `POST /api/taquillero/jornadas/lote` (solo `TAQUILLERO`): recibe `{ fechaDesde, fechaHasta, aforoMaximo, horaInicio?, horaFin? }`. Valida fechas obligatorias, `fechaHasta >= fechaDesde`, rango máximo de `31` días (`<= 30` días de diferencia), `aforoMaximo > 0` y consistencia horaria; crea las fechas faltantes y omite las existentes sin fallar, devolviendo `200 OK` con `{ creadas, totalCreados, totalOmitidas }`.
  - `PATCH /api/taquillero/jornadas/{id}/aforo` (solo `TAQUILLERO`): actualiza `aforoMaximo > 0`; `404` si no existe, `409 Conflict` si `< plazasOcupadas` o colisión optimista.
  - `PATCH /api/taquillero/jornadas/{id}/estado` (solo `TAQUILLERO`): actualiza `estado` (`ABIERTO` | `CERRADO`); `404` si no existe.
- **Contratos de reservas, taquilla y seguridad (`ReservaService`, `ReservaController`, `QrTokenService`, `SecurityConfig`, `GlobalExceptionHandler`):**
  - `POST /api/vecino/reservas` (`{ jornadaId, plazas, bonoId?, usarBonoAutomatico? }`): máximo 1 reserva `ACTIVA` por vecino y jornada (`409 Conflict`), `1..4` plazas, selección FEFO si `usarBonoAutomatico = true`, rechazo `409` si la jornada está `CERRADO` o ya finalizada (`LocalDateTime.of(jornada.fecha, jornada.horaFin) <= ahora`) y reintento optimista acotado (`ADR-0004`).
  - `POST /api/vecino/reservas/{id}/cancelar`: reembolsa usos de bono y libera plazas si `ahora <= LocalDateTime.of(jornada.fecha, jornada.horaInicio).minusHours(2)` (`>= 2 horas` antes de apertura); en caso contrario marca `CANCELADA` con `reembolsado = false`.
  - `POST /api/taquillero/ventas` (`{ jornadaId, plazas }`), `POST /api/taquillero/accesos/validar` (`{ tokenQr }`), `GET /api/taquillero/jornadas/{id}/asistentes` (`AsistentesJornadaResponse`) y `POST /api/taquillero/reservas/{id}/validar-contingencia`.
  - `QrTokenService`: firma y valida el formato `v1:<reservaId>:<jornadaId>:<fechaISO>:<plazas>` con HMAC-SHA256 en tiempo constante (`MessageDigest.isEqual`) y anti-replay de un solo uso.
  - `SecurityConfig`: actualizar rutas públicas a `GET /api/jornadas` y `GET /api/jornadas/*`.
  - `GlobalExceptionHandler`: registrar las excepciones de `Jornada` y mapear `/api/jornadas` y `/api/taquillero/jornadas` en `mensajeConflictoTecnico`.

### C. Frontend (`frontend/src/app/`, Angular 19 standalone + signals)
- **Módulo `jornadas/` y rutas:**
  - Sustituir `frontend/src/app/turnos/*` por `jornadas/jornadas.models.ts`, `jornadas/jornadas.service.ts` (`listarPorFecha`, `listarPorRango`, `obtenerPorId`, `crear`, `crearLote`, `actualizarAforo`, `cambiarEstado`) y `jornadas/public-jornadas.component.ts`.
  - Actualizar `app.routes.ts` y `auth.guards.ts` para usar `/jornadas`, `/vecino/jornadas/:id`, redirección raíz y *fallback* a `/jornadas`.
- **Rejilla semanal de 7 días y filtros sin franjas:**
  - En `/jornadas` (`PublicJornadasComponent`) y Portal Vecino (`VecinoHomeComponent`, pestaña `jornadas`), consultar y mostrar los próximos **7 días** desde la fecha base (`listarPorRango(fechaInicio, sumarDias(fechaInicio, 6))`) en rejilla responsive (`grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3`).
  - Actualizar `QuickFilterStripComponent` eliminando `FiltroFranja` y los chips `Todas`, `Mañana` y `Tarde`; ofrecer navegación semanal (`Esta semana`, `Próx. semana`), selector `<input type="date">` de fecha inicial y toggle `Con plazas`.
  - Reemplazar `TurnoCardComponent` y `TurnoDetailHeaderComponent` por `JornadaCardComponent` (título con fecha legible, horario diario, `ui-aforo-bar`, badge de estado y rotación determinista de las 5 fotografías reales existentes en `frontend/public/images/`) y `JornadaDetailHeaderComponent`.
- **Detalle, reservas, pases QR y taquilla:**
  - Reemplazar `VecinoTurnoDetailComponent` por `VecinoJornadaDetailComponent` con carga directa `GET /api/jornadas/{id}`, FEFO recomendado y texto claro sobre cancelación hasta `2 h` antes de la apertura de la jornada.
  - Actualizar `VecinoReservasTabComponent`, `QrPassCardComponent` y `QrValidatorPanelComponent` para consumir `jornadaId` y mostrar `Jornada · <fecha> · <horaInicio>–<horaFin>`, manteniendo descarga PNG del QR, caché *offline* en `localStorage` con limpieza en `logout()` y aviso orientativo de 2 h antes de apertura.
  - Reemplazar `TaquilleroTurnosTabComponent` por `TaquilleroJornadasTabComponent` (pestaña `jornadas` «Jornadas y aforo»): listado de 7 días, alta individual (defecto `10:00–20:30`), diálogo «Programar calendario» para lotes de hasta **31 días** (con atajos de 7 y 30 días y aforo único), ajuste de aforo, abrir/cerrar jornada y diálogo «Control de puerta» conectado a `GET /api/taquillero/jornadas/{id}/asistentes` + validación de contingencia sin QR (solo habilitada para la jornada de hoy; en jornadas pasadas o futuras el diálogo se abre en modo solo lectura con aviso informativo y sin botón «Validar sin QR»).
  - Actualizar `TaquilleroVentasTabComponent` para seleccionar fecha y cargar directamente la jornada única de ese día (sin selector de franja), emitiendo ventas con `jornadaId`.
  - Eliminar toda referencia visible a «turno», «mañana» o «tarde» en textos de UI, pestañas, alertas, tarjetas y navegación.

## Fuera de alcance

- Control de aforo vivo mediante registro de salidas (*check-in* / *check-out*).
- Reentrada múltiple del mismo código QR (la reentrada física en el día se controla fuera del sistema).
- Subdivisión del aforo diario por zonas o vasos (nado, infantil, general).
- Edición de las migraciones `V1`–`V4` ya aplicadas ni modificación de `docs/adr/0001`–`0004`.
- Pasarela de pago real, notificaciones SMS/WhatsApp, app móvil nativa, cursos, hamacas o bar.

## Criterios de aceptación

1. Dado un esquema PostgreSQL existente con filas en `turnos` (dos franjas `MANANA` y `TARDE` por día) y `reservas` apuntando a `turno_id`, cuando Flyway aplica `V5__migrar_turnos_a_jornadas.sql`, entonces las filas quedan consolidadas en 1 fila por fecha en `jornadas` (`UNIQUE (fecha)`), las reservas conservan sus `jornada_id` válidos sin infringir ningún `CHECK` ni el índice único parcial y no se pierde ninguna fila de `usuarios`, `bonos` ni `reservas`.
2. Dado un `TAQUILLERO` autenticado, cuando envía `POST /api/taquillero/jornadas` con `fecha` y `aforoMaximo = 180` sin horarios, entonces se crea la jornada con `horaInicio = 10:00`, `horaFin = 20:30`, `plazasOcupadas = 0`, `estado = ABIERTO` y devuelve `201 Created`; si envía solo un horario o `horaFin <= horaInicio`, devuelve `400 Bad Request`.
3. Dado que ya existe una jornada para `2026-07-15`, cuando un `TAQUILLERO` intenta crear otra jornada en esa misma `fecha`, entonces recibe `409 Conflict`.
4. Dado un cliente sin autenticar, cuando consulta `GET /api/jornadas?fecha=2026-07-15` o `GET /api/jornadas?fechaDesde=2026-07-15&fechaHasta=2026-07-21`, entonces recibe `200 OK` con las jornadas encontradas ordenadas por `fecha ASC`; si el rango supera 31 días (`fechaHasta - fechaDesde > 30` días), `fechaHasta < fechaDesde`, faltan parámetros o se mezclan `fecha` y `fechaDesde`, recibe `400 Bad Request`.
5. Dado un `TAQUILLERO`, cuando envía `POST /api/taquillero/jornadas/lote` para un rango de 31 días donde ya existían 3 fechas creadas, entonces crea las 28 faltantes (`totalCreados = 28`, `totalOmitidas = 3`, `200 OK`); si el rango supera 31 días, recibe `400 Bad Request`.
6. Dado un `VECINO` autenticado y una jornada `ABIERTO` con plazas, cuando reserva `plazas = 3` con `POST /api/vecino/reservas` (`jornadaId`), entonces ocupa 3 plazas, descuenta del bono elegido o FEFO si `usarBonoAutomatico = true` y recibe `201 Created` con `tokenQr` válido; si ya tiene una reserva `ACTIVA` en esa jornada o la jornada ya finalizó, recibe `409 Conflict`.
7. Dado un `VECINO` cancelando su reserva `ACTIVA` con `>= 2 horas` de antelación respecto a `LocalDateTime.of(jornada.fecha, jornada.horaInicio)`, cuando llama a `POST /api/vecino/reservas/{id}/cancelar`, entonces recupera usos de bono y plazas (`reembolsado = true`); si faltan menos de `2 horas` para la apertura, cancela con `reembolsado = false` sin devolver bono ni liberar plazas.
8. Dado un `TAQUILLERO` validando un `tokenQr` auténtico en `POST /api/taquillero/accesos/validar` correspondiente a la jornada de hoy (`jornada.fecha == LocalDate.now(clock)`), entonces la reserva pasa a `VALIDADA` (`200 OK`) con `jornadaId`, `fecha`, `horaInicio`, `horaFin` y `emailVecino`; un segundo escaneo del mismo QR o un intento sobre una jornada pasada o futura devuelve `409 Conflict`, y un token con firma inválida devuelve `400 Bad Request` sin consultar PostgreSQL.
9. Dado un `TAQUILLERO` consultando `GET /api/taquillero/jornadas/{id}/asistentes` y ejecutando `POST /api/taquillero/reservas/{id}/validar-contingencia` sobre una jornada de hoy, entonces recibe `AsistentesJornadaResponse` actualizado y la validación manual marca `VALIDADA` (`200 OK`) o `409 Conflict` si ya estaba validada/cancelada o si la jornada es pasada o futura.
10. Dado dos hilos concurrentes compitiendo sobre la última plaza de una jornada en PostgreSQL real, cuando ambos ejecutan `reservarVecino` o `venderTaquilla`, entonces exactamente uno triunfa y el otro recibe `409 Conflict` gracias a `@Version` y `CHECK (plazas_ocupadas <= aforo_maximo)`, mientras que con plazas suficientes sobrantes el reintento acotado permite completar ambas operaciones.
11. Dado un visitante o `VECINO` en `/jornadas` o `/vecino`, cuando se carga la pantalla, entonces se invoca `GET /api/jornadas?fechaDesde=...&fechaHasta=...` para 7 días, se renderiza la rejilla de tarjetas de jornada sin filtros de `Mañana` o `Tarde`, y al pulsar una tarjeta se navega a `/vecino/jornadas/:id` cargando el detalle vía `GET /api/jornadas/{id}`.
12. Dado un `TAQUILLERO` en `/taquillero`, cuando accede a «Jornadas y aforo» o «Taquilla», entonces puede programar calendarios de hasta 31 días, abrir «Control de puerta» y vender entradas directas seleccionando únicamente la fecha (sin selector de franja), y la suite Vitest completa + build de producción finalizan con `0` errores y `0` warnings.

## Restricciones

- Stack obligatorio: Java 21, Spring Boot 3.4.x, Flyway + PostgreSQL, Angular 19.2 standalone + signals, Tailwind CSS v4 y librería `src/app/shared/ui/*`.
- Mantener los 6 paquetes por capa en backend (`controller`, `filter`, `model`, `repository`, `security`, `service`) y las directrices de `DESIGN.md` en frontend (Light Mode exterior, `#0B5D73`, `tabular-nums`, sin violeta/lavanda, contraste WCAG AA y áreas táctiles `>= 44px`).
- Mantener pruebas automatizadas con convención `deberia_<comportamiento_esperado>` (JUnit 5 + Mockito + Testcontainers y Vitest) junto con pruebas de sabotaje.
- No modificar `docs/adr/0001`–`0004` ni migraciones `V1`–`V4`.

## Decisiones abiertas

- Ninguna pendiente; decisiones cerradas en sesión de planificación y listas para ejecutar en la siguiente fase.
