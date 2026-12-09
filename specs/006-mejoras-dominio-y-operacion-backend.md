# Spec: Mejoras de dominio, operación y resiliencia en backend (`006-mejoras-dominio-y-operacion-backend`)

## Objetivo

Corregir huecos operativos detectados tras la primera versión completa del backend (reservas en turnos pasados, DTOs sin contexto de turno, ausencia de endpoint de detalle por ID, doble flush y handlers duplicados) y dotar al taquillero y al vecino de programación semanal en lote, control de puerta en vivo con validación de contingencia, selección automática de bono FEFO y reintento optimista acotado.

## Alcance

### A. Mejoras y correcciones sobre lo ya implementado
- **Enriquecimiento de DTOs y consulta `JOIN FETCH`:**
  - Añadir a `ReservaResponse` los campos `fecha` (`LocalDate`), `franja` (`FranjaTurno`), `horaInicio` (`LocalTime`), `horaFin` (`LocalTime`) y `emailVecino` (`String`, `null` en ventas presenciales de `TAQUILLA`).
  - Añadir a `ValidacionQrResponse` los campos `fecha`, `franja`, `horaInicio`, `horaFin` y `emailVecino` (`null` en ventas anónimas).
  - Añadir en `ReservaRepository` una consulta `JOIN FETCH` (`findConDetalleByUsuarioId`) para listar reservas del vecino sin provocar consultas N+1 al leer `turno`, `usuario` o `bono`.
- **Bloqueo de operaciones sobre turnos ya finalizados:**
  - En `ReservaService.reservarVecino` y `ReservaService.venderTaquilla`, comprobar con `Clock` que `LocalDateTime.of(turno.getFecha(), turno.getHoraFin()).isAfter(LocalDateTime.now(clock))`; si el turno ya finalizó, rechazar con `409 Conflict` («El turno ya ha finalizado»).
- **Consulta pública de turno por ID:**
  - Exponer `GET /api/turnos/{id}` (`permitAll()` en `SecurityConfig`): devuelve `200 OK` con `TurnoResponse` o `404 Not Found` si no existe.
- **Limpieza interna y consolidación de errores HTTP:**
  - Eliminar el doble `saveAndFlush` en `ReservaService` al asignar `tokenQr`, realizando `save` inicial para obtener `id` y asignando el token firmado dentro de la misma transacción.
  - Consolidar `AuthExceptionHandler`, `BonoExceptionHandler`, `ReservaExceptionHandler` y `TurnoExceptionHandler` en un único `GlobalExceptionHandler` en `es.chapuzonbarrio.controller`, preservando exactamente todos los códigos HTTP (`400`, `401`, `403`, `404`, `409`) y mensajes saneados verificados en `001`–`004`.

### B. Nuevas funcionalidades de backend
- **F1 — Programación semanal / en lote de turnos (`POST /api/taquillero/turnos/lote`, solo `TAQUILLERO`):**
  - Request `CrearTurnosLoteRequest`: `{ fechaDesde, fechaHasta, aforoManana, aforoTarde, horaInicioManana?, horaFinManana?, horaInicioTarde?, horaFinTarde? }`.
  - Validaciones (`400 Bad Request`): fechas obligatorias, `fechaHasta >= fechaDesde`, rango máximo de `14` días inclusive (`ChronoUnit.DAYS.between(fechaDesde, fechaHasta) <= 13`), `aforoManana > 0`, `aforoTarde > 0`, y consistencia horaria si se envían horarios personalizados.
  - Recorre cada día del rango para `MANANA` y `TARDE`: crea los turnos que no existan aún y omite los que ya existan para `(fecha, franja)` sin fallar por duplicado.
  - Devuelve `200 OK` con `TurnosLoteResponse`: `{ creados: List<TurnoResponse>, totalCreados: int, totalOmitidos: int }`.
- **F2 — Control de puerta y validación de contingencia sin QR:**
  - Exponer `GET /api/taquillero/turnos/{id}/asistentes` (solo `TAQUILLERO`):
    - Devuelve `404 Not Found` si no existe el turno.
    - Devuelve `200 OK` con `AsistentesTurnoResponse`: `{ turnoId, aforoMaximo, plazasOcupadas, plazasLibres, plazasYaValidadas, plazasPendientesLlegar, plazasVentaTaquilla, reservas: List<AsistenteReservaItem> }`.
    - `AsistenteReservaItem`: `{ reservaId, origen, modalidadPago, plazas, estado, emailVecino, nombreVecino, creadoEn, validadaEn }`.
    - Los totales contabilizan únicamente reservas no canceladas (`plazasYaValidadas` = suma de `plazas` en estado `VALIDADA`; `plazasPendientesLlegar` = suma en estado `ACTIVA`; `plazasVentaTaquilla` = suma con `origen == TAQUILLA` y estado distinto de `CANCELADA`). `reservas` incluye las reservas `ACTIVA` y `VALIDADA` del turno, ordenadas primero `ACTIVA` y después por `creadoEn DESC, id DESC`.
  - Exponer `POST /api/taquillero/reservas/{id}/validar-contingencia` (solo `TAQUILLERO`):
    - Permite al taquillero validar manualmente una reserva en puerta cuando el vecino no puede mostrar el móvil.
    - Devuelve `404 Not Found` si no existe la reserva, `409 Conflict` si su estado ya es `VALIDADA` o `CANCELADA` (protegido por `@Version`), y `200 OK` con `ValidacionQrResponse` al marcarla `VALIDADA`.
- **F3 — Soporte de selección automática FEFO de bono (`usarBonoAutomatico`):**
  - Ampliar `CrearReservaVecinoRequest` con campo opcional `Boolean usarBonoAutomatico` (por defecto `false` / nulo).
  - Si `bonoId != null`: consume del bono indicado (comportamiento actual).
  - Si `bonoId == null && Boolean.TRUE.equals(usarBonoAutomatico)`: busca entre los bonos del vecino autenticados aquel con `fechaCaducidad >= hoy` y `usosRestantes >= plazas`, ordenado por `fechaCaducidad ASC, id ASC` (FEFO), y consume de él; si no existe ninguno elegible, lanza `409 Conflict` («No dispones de ningún bono activo con usos suficientes»).
  - Si `bonoId == null` y no se pide automático: mantiene `PAGADO_TAQUILLA`.
- **F5 — Reintento acotado ante colisión optimista (`@Version`) cuando quedan plazas libres (ADR-0004):**
  - En la ejecución de `reservarVecino` y `venderTaquilla`, envolver cada intento en una transacción independiente corta (`TransactionTemplate` con `PROPAGATION_REQUIRES_NEW`) con un máximo de `3` intentos totales ante `ObjectOptimisticLockingFailureException` / `OptimisticLockingFailureException`.
  - Si tras el reintento quedan plazas suficientes y el turno sigue `ABIERTO` y vigente, la reserva/venta triunfa sin devolver `409`.
  - Si el turno se quedó sin plazas, está `CERRADO`, ya finalizó o persiste la colisión en el 3.º intento, responde `409 Conflict`.

## Fuera de alcance

- Cambios destructivos o nuevas tablas en migraciones Flyway `V1`–`V4` (no se requieren columnas nuevas para ninguna de estas mejoras).
- Pasarela de pago real, notificaciones SMS/WhatsApp/email, cursos, hamacas o bar.
- Validación de firma QR en cliente o relajación de anti-replay.

## Criterios de aceptación

1. Dado un vecino con reservas y ventas asociadas, cuando consulta `GET /api/vecino/reservas` o `POST /api/taquillero/accesos/validar`, entonces `ReservaResponse` y `ValidacionQrResponse` incluyen `fecha`, `franja`, `horaInicio`, `horaFin` y `emailVecino` (`null` en venta de taquilla).
2. Dado un turno `ABIERTO` cuya `fecha` y `horaFin` son anteriores al instante actual (`Clock`), cuando un vecino intenta reservar o un taquillero intenta vender entradas en ese turno, entonces recibe `409 Conflict` sin modificar `plazasOcupadas`.
3. Dado cualquier cliente sin autenticar, cuando consulta `GET /api/turnos/{id}`, entonces recibe `200 OK` con el turno o `404 Not Found` si no existe.
4. Dado un `TAQUILLERO`, cuando envía `POST /api/taquillero/turnos/lote` para un rango de 3 días donde ya existía 1 turno, entonces crea los 5 turnos faltantes con `totalCreados = 5` y `totalOmitidos = 1` (`200 OK`); si el rango supera 14 días o `fechaHasta < fechaDesde`, recibe `400 Bad Request`.
5. Dado un turno con 1 reserva `ACTIVA` de 2 plazas (vecino), 1 reserva `VALIDADA` de 1 plaza (vecino) y 1 venta de taquilla `ACTIVA` de 3 plazas, cuando el `TAQUILLERO` consulta `GET /api/taquillero/turnos/{id}/asistentes`, entonces recibe `plazasYaValidadas = 1`, `plazasPendientesLlegar = 5`, `plazasVentaTaquilla = 3` y el listado de asistentes con nombre y email del vecino (si aplica).
6. Dado una reserva `ACTIVA` en puerta cuyo titular no puede mostrar su QR, cuando el `TAQUILLERO` invoca `POST /api/taquillero/reservas/{id}/validar-contingencia`, entonces pasa a `VALIDADA` (`200 OK`); si se invoca de nuevo o estaba `CANCELADA`, recibe `409 Conflict`.
7. Dado un `VECINO` con un bono que caduca en 5 días (con 4 usos) y otro que caduca en 80 días (con 10 usos), cuando reserva `2` plazas con `bonoId = null` y `usarBonoAutomatico = true`, entonces el sistema descuenta 2 usos del bono que caduca en 5 días (FEFO).
8. Dado un turno `ABIERTO` con 20 plazas libres sobre el que dos hilos simulan una colisión optimista en `Turno` mientras sigue habiendo cupo, cuando ambos ejecutan `reservarVecino` o `venderTaquilla`, entonces el reintento acotado permite que ambas operaciones completen sin error `409`; en cambio, sobre la última plaza libre (1 plaza), exactamente uno triunfa y el otro recibe `409 Conflict`.
9. Dado un acceso no autorizado (`VECINO` llamando a `/api/taquillero/**` o sin token), los nuevos endpoints responden `403 Forbidden` y `401 Unauthorized` respectivamente, y todos los errores HTTP siguen pasando por el único `GlobalExceptionHandler`.

## Restricciones

- Mantener los 6 paquetes por capa (`controller`, `filter`, `model`, `repository`, `security`, `service`) y `AGENTS.md`.
- Mantener el 100% de compatibilidad con las specs `001`–`004` y sus 133 tests existentes.
- Todos los tests nuevos siguen la convención `deberia_<comportamiento_esperado>`, ejecutando tanto unitarios/WebMvc (`./mvnw test`) como pruebas de sabotaje.
- No modificar migraciones SQL existentes ni añadir secretos.

## Decisiones abiertas

- Ninguna pendiente; alcance y contratos cerrados para implementar tras confirmación del usuario.
