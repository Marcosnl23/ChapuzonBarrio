# Spec: Reservas, cancelación con ventana de 2 horas, venta en taquilla y validación QR (backend y base de datos)

## Objetivo
Permitir a los vecinos reservar entre 1 y 4 plazas por turno (canjeando usos de un bono activo o con pago simulado en taquilla) y cancelar recuperando bono y plaza dentro de la ventana de 2 horas, y al taquillero vender entradas presenciales y validar entradas QR firmadas con HMAC-SHA256 en puerta con control anti-replay.

## Alcance
- Persistir la entidad `Reserva` en PostgreSQL mediante migración Flyway `V4__create_reservas.sql` con:
  - `id bigint generated always as identity primary key`
  - `turno_id bigint not null references turnos(id)`
  - `usuario_id bigint references usuarios(id)` (obligatorio cuando `origen = 'VECINO'`, `null` en ventas presenciales anónimas de taquilla)
  - `bono_id bigint references bonos(id)` (obligatorio cuando `modalidad_pago = 'BONO'`, `null` en `PAGADO_TAQUILLA`)
  - `origen varchar(16) not null check (origen in ('VECINO', 'TAQUILLA'))`
  - `modalidad_pago varchar(24) not null check (modalidad_pago in ('BONO', 'PAGADO_TAQUILLA'))`
  - `plazas integer not null check (plazas between 1 and 4)`
  - `estado varchar(16) not null default 'ACTIVA' check (estado in ('ACTIVA', 'VALIDADA', 'CANCELADA'))`
  - `token_qr varchar(255) unique`
  - `validada_en timestamptz`
  - `cancelada_en timestamptz`
  - `version bigint not null default 0`
  - `creado_en timestamptz not null default now()`
  - Invariantes SQL adicionales:
    - `check ((origen = 'VECINO' and usuario_id is not null) or (origen = 'TAQUILLA' and modalidad_pago = 'PAGADO_TAQUILLA'))`
    - `check ((modalidad_pago = 'BONO' and bono_id is not null) or (modalidad_pago = 'PAGADO_TAQUILLA' and bono_id is null))`
    - Índice único parcial `reservas_vecino_turno_activa_uidx on reservas (usuario_id, turno_id) where usuario_id is not null and estado = 'ACTIVA'` (máximo 1 reserva activa por vecino y turno).
    - Índices `reservas_turno_id_idx on reservas (turno_id)` y `reservas_bono_id_idx on reservas (bono_id)`.
    - `alter table reservas enable row level security;` (sin políticas públicas; acceso exclusivo JDBC).
- Configuración de firma QR (`app.qr.secret: ${QR_SECRETO:${JWT_SECRETO}}`, mínimo 32 bytes; la aplicación falla al arrancar si falta o no alcanza 32 bytes).
- Servicio `QrTokenService` (ADR-0002):
  - Formato compacto `<payloadBase64Url>.<firmaHmacSha256Base64Url>` con payload `v1:<reservaId>:<turnoId>:<fechaISO>:<plazas>`.
  - Validación criptográfica en tiempo constante (`MessageDigest.isEqual`) y parseo estricto sin consultar la base de datos ante tokens malformados o con firma alterada (`400 Bad Request`).
- Regla de cierre de turno: un turno en estado `CERRADO` rechaza nuevas reservas o ventas (`409 Conflict`), pero las reservas ya confirmadas se mantienen válidas para validarse en puerta o cancelarse.
- Endpoints REST para `VECINO`:
  - `POST /api/vecino/reservas`: recibe `{ turnoId, plazas (1..4), bonoId? }`.
    - Valida que el vecino no tenga otra reserva `ACTIVA` en ese `turnoId` (`409 Conflict`).
    - Ocupa `plazas` en `TurnoService.ocuparPlazas(turnoId, plazas)` (`404` si no existe turno; `409` si turno `CERRADO`, sin plazas o colisión optimista).
    - Si `bonoId != null`, descuenta `plazas` usos en `BonoService.consumirUsos(bonoId, usuarioId, plazas)` (`403` si bono ajeno; `404` si no existe; `409` si caducado o saldo insuficiente), haciendo rollback atómico de la ocupación de turno si el bono falla.
    - Persiste la reserva, genera `tokenQr` firmado con el `id` persistido y devuelve `201 Created` con `ReservaResponse`.
  - `GET /api/vecino/reservas`: devuelve historial propio del vecino (`creadoEn DESC, id DESC`) con su `tokenQr` y estado (`200 OK`).
  - `POST /api/vecino/reservas/{id}/cancelar`:
    - Valida titularidad (`403 Forbidden` si pertenece a otro vecino), existencia (`404`) y estado `ACTIVA` (`409 Conflict` si ya `CANCELADA` o `VALIDADA`).
    - Ventana de cancelación de 2 horas respecto al inicio del turno (`LocalDateTime.of(turno.fecha, turno.horaInicio)` en zona de `Clock`):
      - Si `ahora <= inicioTurno.minusHours(2)` (`>= 2 horas` de antelación): marca `CANCELADA`, libera `plazas` en `TurnoService.liberarPlazas` y, si `modalidadPago == BONO`, devuelve `plazas` usos en `BonoService.devolverUsos` (`reembolsado = true`).
      - Si `ahora > inicioTurno.minusHours(2)` (`< 2 horas`): marca `CANCELADA` sin liberar plazas ni devolver usos del bono (`reembolsado = false`).
- Endpoints REST para `TAQUILLERO`:
  - `POST /api/taquillero/ventas`: recibe `{ turnoId, plazas (1..4) }`, ocupa plazas en `TurnoService.ocuparPlazas` (`origen = TAQUILLA`, `modalidadPago = PAGADO_TAQUILLA`), persiste la venta, genera `tokenQr` y devuelve `201 Created`.
  - `POST /api/taquillero/accesos/validar`: recibe `{ tokenQr }`, valida criptográficamente con `QrTokenService` sin tocar BD (`400 Bad Request` si es inválido o alterado), busca la reserva (`404` si no existe), verifica correspondencia de payload y estado `ACTIVA` (`409 Conflict` si ya `VALIDADA` anti-replay o `CANCELADA`), actualiza a `VALIDADA` con `validadaEn` (`@Version`) y devuelve `200 OK` con `ValidacionQrResponse`.

## Fuera de alcance
- Interfaz de usuario en Angular (se diseñará e implementará tras completar todo el backend).
- Pasarela de pago real con tarjeta o Bizum.
- Generación de imagen PNG del QR (el backend devuelve el token compacto `tokenQr` para renderizar en cliente).
- Notificaciones por SMS, email o WhatsApp.

## Criterios de aceptación
1. Dado un `VECINO` autenticado, un turno `ABIERTO` con plazas y un bono `ACTIVO` propio con saldo suficiente, cuando envía `POST /api/vecino/reservas` con `plazas = 3` y `bonoId`, entonces ocupa 3 plazas del turno, descuenta 3 usos del bono, genera un `tokenQr` HMAC-SHA256 válido y devuelve `201 Created`.
2. Dado un `VECINO` autenticado reservando sin bono (`bonoId = null`), cuando envía `POST /api/vecino/reservas` con `plazas = 2`, entonces ocupa 2 plazas con `modalidadPago = PAGADO_TAQUILLA`, genera `tokenQr` y devuelve `201 Created`.
3. Dado un `VECINO` reservando con un bono caducado o sin usos suficientes, cuando envía `POST /api/vecino/reservas`, entonces recibe `409 Conflict` y las `plazasOcupadas` del turno permanecen sin cambios (rollback atómico).
4. Dado un `VECINO` que ya tiene una reserva `ACTIVA` en un turno, cuando intenta crear otra reserva en el mismo turno, entonces recibe `409 Conflict` (respaldado por índice único parcial en PostgreSQL).
5. Dado un payload con `plazas < 1` o `plazas > 4`, cuando se envía a `POST /api/vecino/reservas` o `POST /api/taquillero/ventas`, entonces recibe `400 Bad Request`.
6. Dado un `VECINO` intentando cancelar su reserva `ACTIVA` cuando faltan exactamente `2 horas` o más para el inicio del turno, cuando llama a `POST /api/vecino/reservas/{id}/cancelar`, entonces queda `CANCELADA`, recupera los usos del bono (`reembolsado = true`) y las plazas vuelven al aforo disponible del turno; si la cancelación ocurre con menos de `2 horas`, queda `CANCELADA` con `reembolsado = false`, sin devolver bono ni liberar plazas.
7. Dado un `VECINO` intentando cancelar la reserva de otro usuario, cuando llama a cancelar, entonces recibe `403 Forbidden`; si intenta cancelar una reserva ya `CANCELADA` o `VALIDADA`, recibe `409 Conflict`.
8. Dado un `TAQUILLERO`, cuando envía `POST /api/taquillero/ventas` sobre un turno `ABIERTO` con plazas, entonces ocupa las plazas con `PAGADO_TAQUILLA` y devuelve `201 Created` con `tokenQr`; si el turno está `CERRADO` o sin plazas suficientes, recibe `409 Conflict`.
9. Dado cualquier token QR con formato inválido o firma HMAC alterada, cuando se envía a `POST /api/taquillero/accesos/validar`, entonces se rechaza con `400 Bad Request` antes de consultar PostgreSQL.
10. Dado un `tokenQr` auténtico de una reserva `ACTIVA` (incluso si el turno se cerró posteriormente a `CERRADO`), cuando el `TAQUILLERO` lo valida en `POST /api/taquillero/accesos/validar`, entonces pasa a `VALIDADA` (`200 OK`); si se vuelve a escanear el mismo QR (anti-replay) o la reserva fue `CANCELADA`, devuelve `409 Conflict`.
11. Dado un `VECINO` intentando acceder a `/api/taquillero/ventas` o `/api/taquillero/accesos/validar`, o un `TAQUILLERO` a `/api/vecino/reservas`, o peticiones sin token, entonces reciben `403 Forbidden` o `401 Unauthorized`.
12. Dado dos hilos concurrentes compitiendo sobre la última plaza de un turno o validando simultáneamente el mismo `tokenQr` válido en PostgreSQL real, entonces exactamente uno triunfa y el segundo recibe `409 Conflict` sin *overbooking* ni doble validación.

## Restricciones
- Stack obligatorio: Java 21, Spring Boot 3.4.x, Flyway + PostgreSQL (`supabase-postgres-best-practices`).
- Código organizado dentro del paquete de *feature* `es.chapuzonbarrio.reservas`.
- Firma QR HMAC-SHA256 con comparación en tiempo constante (`MessageDigest.isEqual`) según `docs/adr/0002-validacion-qr-firmado.md` y sin consultar BD ante firmas inválidas.
- No exponer mensajes internos de excepciones técnicas (`OptimisticLockingFailureException`, `DataIntegrityViolationException`) en respuestas `409` al cliente.
- Todos los tests de aceptación siguen el formato `deberia_<comportamiento_esperado>`.
- No tocar `frontend/` en esta especificación.

## Decisiones abiertas
- Ninguna pendiente; decisiones cerradas para implementar.
