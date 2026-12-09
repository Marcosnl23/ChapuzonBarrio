# Spec: Turnos diarios y control de aforo (backend y base de datos)

## Objetivo
Permitir configurar los dos turnos diarios de la piscina municipal (`MANANA` y `TARDE`) con aforo máximo por franja, consultar las plazas libres de forma pública y evitar el *overbooking* concurrente al consumir o liberar plazas en PostgreSQL.

## Alcance
- Persistir la entidad `Turno` en PostgreSQL mediante migración Flyway `V2__create_turnos.sql` con `id` (`bigint generated always as identity`), `fecha` (`date`), `franja` (`MANANA` | `TARDE`), `hora_inicio` (`time`), `hora_fin` (`time`), `aforo_maximo` (`integer > 0`), `plazas_ocupadas` (`integer >= 0` y `<= aforo_maximo`), `estado` (`ABIERTO` | `CERRADO`, por defecto `ABIERTO`), `version` (`bigint` para `@Version`) y `creado_en` (`timestamptz`).
- Garantizar unicidad por `(fecha, franja)` mediante restricción en PostgreSQL (`409 Conflict` si se intenta crear un turno duplicado para la misma fecha y franja) y `CHECK (hora_fin > hora_inicio)`.
- Exponer `POST /api/taquillero/turnos` (solo `TAQUILLERO`): crea un turno con `fecha`, `franja`, `aforoMaximo` (> 0) y horarios opcionales (`horaInicio`, `horaFin`); si se omiten ambos horarios, aplica `10:00–14:30` para `MANANA` y `15:30–20:30` para `TARDE`; si se envía solo uno o `horaFin <= horaInicio`, rechaza con `400 Bad Request`; devuelve `201 Created` con `plazasOcupadas = 0`, `plazasLibres = aforoMaximo` y `estado = ABIERTO`.
- Exponer `PATCH /api/taquillero/turnos/{id}/aforo` (solo `TAQUILLERO`): actualiza `aforoMaximo` (> 0); rechaza con `404 Not Found` si no existe el turno y con `409 Conflict` si el nuevo aforo es inferior a `plazasOcupadas` o si hay colisión optimista.
- Exponer `PATCH /api/taquillero/turnos/{id}/estado` (solo `TAQUILLERO`): actualiza `estado` a `ABIERTO` o `CERRADO`; devuelve `200 OK` con el turno actualizado o `404 Not Found` si no existe.
- Exponer consulta pública `GET /api/turnos?fecha=YYYY-MM-DD` (`permitAll()` en Spring Security): devuelve la lista de turnos de esa fecha ordenada por franja (`MANANA`, `TARDE`) con `id`, `fecha`, `franja`, `horaInicio`, `horaFin`, `aforoMaximo`, `plazasOcupadas`, `plazasLibres` y `estado` (devuelve lista vacía `[]` si no hay turnos para esa fecha, y `400 Bad Request` si falta `fecha` o su formato es inválido).
- Proveer operación transaccional interna de dominio en `TurnoService`:
  - `ocuparPlazas(Long turnoId, int cantidad)`: rechaza con `400`/`IllegalArgumentException` si `cantidad <= 0`, con `404` si no existe el turno, y con `409 Conflict` si el turno está `CERRADO`, si `plazasOcupadas + cantidad > aforoMaximo` o si falla el bloqueo optimista (`@Version`).
  - `liberarPlazas(Long turnoId, int cantidad)`: permite liberar plazas incluso si el turno está `CERRADO`; rechaza si `cantidad <= 0`, si no existe el turno o si `plazasOcupadas - cantidad < 0`, protegido igualmente por `@Version` y `CHECK`.

## Fuera de alcance
- Interfaz de usuario en Angular (diferida hasta completar toda la lógica de backend y base de datos).
- Reservas de vecinos, límite de 1 reserva por turno o máximo de 4 entradas por operación (pertenece a la spec de reservas).
- Venta presencial en taquilla, canje de bonos de 10 o 20 baños, emisión o validación de QR y ventana de cancelación de 2 horas.
- Efecto sobre reservas activas al cerrar un turno (se definirá en la spec de reservas).
- Cursos de natación, alquiler de hamacas o gestión de bar/cafetería.

## Criterios de aceptación
1. Dado un usuario autenticado con rol `TAQUILLERO`, cuando envía `POST /api/taquillero/turnos` con fecha, franja `MANANA` y `aforoMaximo = 100` sin horarios explícitos, entonces se persiste el turno con `horaInicio = 10:00`, `horaFin = 14:30`, `plazasOcupadas = 0`, `estado = ABIERTO` y recibe `201 Created` con `plazasLibres = 100`.
2. Dado un `TAQUILLERO` creando un turno con `horaInicio = 09:30` y `horaFin = 14:00` para `MANANA`, cuando envía `POST /api/taquillero/turnos`, entonces se persisten esos horarios personalizados; si envía `horaFin <= horaInicio` o un único campo horario incompleto, recibe `400 Bad Request`.
3. Dado un usuario autenticado con rol `VECINO` o sin autenticar, cuando intenta llamar a `POST /api/taquillero/turnos`, `PATCH /api/taquillero/turnos/{id}/aforo` o `PATCH /api/taquillero/turnos/{id}/estado`, entonces recibe `403 Forbidden` (con rol `VECINO`) o `401 Unauthorized` (sin token).
4. Dado que ya existe un turno para `(2026-07-15, MANANA)`, cuando un `TAQUILLERO` intenta crear otro turno para la misma fecha y franja, entonces recibe `409 Conflict`.
5. Dado un payload de creación o actualización con `aforoMaximo <= 0`, `fecha` nula, `franja` inválida o `estado` inválido, cuando se envía a la API, entonces recibe `400 Bad Request`.
6. Dado un turno con `aforoMaximo = 100` y `plazasOcupadas = 40`, cuando el `TAQUILLERO` actualiza el aforo a `35`, entonces recibe `409 Conflict` y el aforo permanece en `100`.
7. Dado un turno en estado `CERRADO`, cuando una operación de dominio intenta `ocuparPlazas`, entonces se rechaza con `409 Conflict` sin modificar `plazasOcupadas`; en cambio, `liberarPlazas` sobre un turno `CERRADO` con plazas ocupadas sí decrementa `plazasOcupadas`.
8. Dado un turno con `aforoMaximo = 10` y `plazasOcupadas = 9` (1 plaza libre), cuando dos hilos concurrentes ejecutan `ocuparPlazas(turnoId, 1)` simultáneamente sobre PostgreSQL real, entonces exactamente uno triunfa dejando `plazasOcupadas = 10` y el otro falla con `409 Conflict` sin superar nunca `aforoMaximo`.
9. Dado un intento directo o bug SQL de fijar `plazas_ocupadas > aforo_maximo` o `plazas_ocupadas < 0`, cuando se ejecuta contra PostgreSQL, entonces la restricción `CHECK` de `turnos` rechaza la operación.
10. Dado cualquier cliente sin cabecera `Authorization`, cuando consulta `GET /api/turnos?fecha=2026-07-15`, entonces recibe `200 OK` con los turnos de esa fecha ordenados por franja (`MANANA`, `TARDE`) y sus `plazasLibres` calculadas.

## Restricciones
- Stack obligatorio: Java 21, Spring Boot 3.4.x, Flyway + PostgreSQL (`supabase-postgres-best-practices`).
- Código organizado dentro del paquete de *feature* `es.chapuzonbarrio.turnos` (con ajuste mínimo necesario en `SecurityConfig` para permitir `GET /api/turnos`).
- Bloqueo optimista obligatorio con `@Version` en JPA y `CHECK` en PostgreSQL según `docs/adr/0001-control-concurrencia-aforo.md`.
- Todos los tests de aceptación (unitarios, web MVC y de integración concurrente con Testcontainers) siguen el formato `deberia_<comportamiento_esperado>`.
- No tocar `frontend/` en esta especificación.

## Decisiones abiertas
- Ninguna pendiente; decisiones cerradas para implementar.
