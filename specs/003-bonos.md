# Spec: Bonos de baños y control de caducidad (backend y base de datos)

## Objetivo
Permitir emitir en taquilla y comprar (de forma simulada) bonos digitales de 10 o 20 baños para vecinos, controlando su caducidad y saldo restante en PostgreSQL sin posibilidad de usos negativos ni pérdidas de cartulinas físicas.

## Alcance
- Persistir la entidad `Bono` en PostgreSQL mediante migración Flyway `V3__create_bonos.sql` con:
  - `id bigint generated always as identity primary key`
  - `usuario_id bigint not null references usuarios(id)`
  - `tipo varchar(16) not null check (tipo in ('DIEZ_BANOS', 'VEINTE_BANOS'))`
  - `usos_totales integer not null check (usos_totales in (10, 20))`
  - `usos_restantes integer not null check (usos_restantes >= 0 and usos_restantes <= usos_totales)`
  - `fecha_compra date not null`
  - `fecha_caducidad date not null check (fecha_caducidad >= fecha_compra)`
  - `version bigint not null default 0` (para `@Version` en JPA)
  - `creado_en timestamptz not null default now()`
  - Índice `bonos_usuario_id_idx` sobre `(usuario_id, fecha_caducidad)` y RLS habilitado (`alter table bonos enable row level security`).
- Regla de caducidad configurable (`app.bonos.validez-dias`, `90` días por defecto desde `fechaCompra`, vía `BONOS_VALIDEZ_DIAS`): un bono está vigente hasta `fechaCaducidad` inclusive y pasa a `CADUCADO` al día siguiente (`hoy > fechaCaducidad`).
- Permitir múltiples bonos activos simultáneamente por vecino.
- Calcular el estado en respuesta (`EstadoBono`):
  - `CADUCADO` si `hoy > fechaCaducidad`
  - `AGOTADO` si vigente y `usosRestantes == 0`
  - `ACTIVO` si vigente y `usosRestantes > 0`
- Exponer endpoints REST:
  - `POST /api/vecino/bonos` (solo `VECINO`, compra simulada): recibe `{ tipo }` (`DIEZ_BANOS` | `VEINTE_BANOS`), crea el bono para el usuario autenticado con `usosTotales = 10 | 20`, `usosRestantes = usosTotales`, `fechaCompra = hoy` y `fechaCaducidad = hoy + validezDias`; devuelve `201 Created` con `BonoResponse`.
  - `GET /api/vecino/bonos` (solo `VECINO`): devuelve la lista de bonos del usuario autenticado ordenada por `fechaCaducidad ASC, id ASC` (`200 OK`).
  - `POST /api/taquillero/bonos` (solo `TAQUILLERO`, emisión en taquilla): recibe `{ emailVecino, tipo }`, busca al usuario destino (`404 Not Found` si no existe; `409 Conflict` si el usuario destino no tiene rol `VECINO`), crea el bono para ese vecino y devuelve `201 Created`.
  - `GET /api/taquillero/bonos?emailVecino=...` (solo `TAQUILLERO`): devuelve los bonos del vecino indicado ordenados por `fechaCaducidad ASC, id ASC` (`200 OK`, `400 Bad Request` si falta o es inválido `emailVecino`, `404 Not Found` si no existe).
- Proveer operaciones transaccionales internas de dominio en `BonoService` (consumidas por la futura spec `004-reservas-qr`), protegidas con `@Version` en JPA y `CHECK` en PostgreSQL:
  - `consumirUsos(Long bonoId, Long usuarioId, int cantidad)`: rechaza `cantidad <= 0` (`400`), bono inexistente (`404`), bono perteneciente a otro usuario (`403`), bono caducado (`409`) o `usosRestantes < cantidad` (`409` sin dejar saldo negativo), decrementando `usosRestantes`.
  - `devolverUsos(Long bonoId, int cantidad)`: rechaza `cantidad <= 0` (`400`), bono inexistente (`404`) o si `usosRestantes + cantidad > usosTotales` (`409`), incrementando `usosRestantes` (permite devolución aunque haya pasado el tiempo según la regla de cancelación de reservas).

## Fuera de alcance
- Interfaz de usuario en Angular (diferida hasta completar toda la lógica backend + BD).
- Pasarela de pago real con tarjeta o Bizum (la compra del vecino es simulada).
- Reservas de turnos, límite de 4 entradas por operación, emisión/validación de QR y ventana de cancelación de 2 horas (pertenece a `004-reservas-qr`).
- Transferencia de bonos entre vecinos.

## Criterios de aceptación
1. Dado un usuario autenticado con rol `VECINO`, cuando envía `POST /api/vecino/bonos` con `tipo = DIEZ_BANOS` o `VEINTE_BANOS`, entonces recibe `201 Created` con `usosTotales` (`10` o `20`), `usosRestantes` igual a `usosTotales`, `fechaCaducidad = fechaCompra + 90 días` y `estado = ACTIVO`.
2. Dado un `VECINO` con varios bonos (incluyendo varios activos simultáneamente, uno agotado y otro caducado), cuando consulta `GET /api/vecino/bonos`, entonces recibe `200 OK` solo con sus bonos propios y con su `estado` calculado correctamente (`ACTIVO`, `AGOTADO`, `CADUCADO`), siendo vigente el día exacto de `fechaCaducidad` (`hoy == fechaCaducidad`) y `CADUCADO` al día siguiente.
3. Dado un usuario autenticado con rol `TAQUILLERO`, cuando envía `POST /api/taquillero/bonos` con `emailVecino` de un usuario `VECINO` existente y `tipo = VEINTE_BANOS`, entonces emite el bono para ese vecino con `201 Created` y puede consultarlo con `GET /api/taquillero/bonos?emailVecino=...`.
4. Dado `POST /api/taquillero/bonos` con un `emailVecino` inexistente o de un usuario con rol `TAQUILLERO`, cuando se envía la petición, entonces recibe `404 Not Found` (inexistente) o `409 Conflict` (no es `VECINO`).
5. Dado un `VECINO` intentando acceder a `/api/taquillero/bonos`, un `TAQUILLERO` intentando acceder a `/api/vecino/bonos`, o una petición sin token, cuando se invoca la API, entonces recibe `403 Forbidden` o `401 Unauthorized`.
6. Dado un payload inválido (`tipo` nulo/desconocido o `emailVecino` vacío/inválido), cuando se envía a la API, entonces recibe `400 Bad Request`.
7. Dado un bono caducado (`hoy > fechaCaducidad`) o con `usosRestantes = 2` intentando consumir `3` usos, cuando se ejecuta `consumirUsos`, entonces se rechaza con `409 Conflict` sin modificar `usosRestantes` ni dejar saldo negativo.
8. Dado un bono perteneciente a otro vecino, cuando se ejecuta `consumirUsos` con un `usuarioId` distinto al titular, entonces se rechaza sin modificar el saldo.
9. Dado un bono con `usosRestantes < usosTotales`, cuando se ejecuta `devolverUsos`, entonces incrementa `usosRestantes`; si supera `usosTotales` o en SQL directo se intenta `usos_restantes < 0` o `usos_restantes > usos_totales`, la operación se rechaza (`409` / `CHECK`).
10. Dado un bono con `usosRestantes = 1`, cuando dos hilos concurrentes ejecutan `consumirUsos(bonoId, usuarioId, 1)` simultáneamente sobre PostgreSQL real, entonces exactamente uno triunfa dejando `usosRestantes = 0` y el otro falla con `409 Conflict` / colisión optimista sin dejar saldo negativo.

## Restricciones
- Stack obligatorio: Java 21, Spring Boot 3.4.x, Flyway + PostgreSQL (`supabase-postgres-best-practices`).
- Código organizado dentro del paquete de *feature* `es.chapuzonbarrio.bonos`.
- Bloqueo optimista obligatorio con `@Version` en JPA y `CHECK` en PostgreSQL.
- No exponer mensajes internos de excepciones técnicas (`OptimisticLockingFailureException`, `DataIntegrityViolationException`) en respuestas `409` al cliente.
- Todos los tests de aceptación siguen el formato `deberia_<comportamiento_esperado>`.
- No tocar `frontend/` en esta especificación.

## Decisiones abiertas
- Ninguna pendiente; decisiones cerradas para implementar.
