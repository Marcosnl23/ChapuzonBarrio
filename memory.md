# Memoria de trabajo — ChapuzónBarrio

## Rama actual
- `feat/002-turnos-aforo` (basada en `main` `28aa2a1`, tras merge de PR #2 `feat/001-auth-roles`)

## Estado actual
- **Fase:** `BE-002` (`specs/002-turnos-aforo.md`, solo backend + BD) implementada por OpenCode y revisada (`terminada` en backend; pendiente de confirmación de commit y paso a `003-bonos`). Estrategia acordada con el usuario: completar primero toda la lógica backend y base de datos (`002-turnos-aforo`, `003-bonos`, `004-reservas-qr`) antes de diseñar e implementar el frontend.
- **Completado:**
  - Creados los 3 ADRs referenciados en `README.md` (`0001`, `0002`, `0003`) — commit `9bb4df6`.
  - Cerrada y fusionada en `main` la spec `specs/001-auth-roles.md` (PR #2, merge `28aa2a1`): backend JWT/Security/Flyway `V1` (`64b9657`) + frontend `FE-1` (`6af9762`) y `FE-2` (`538d0a8`).
  - Creado y confirmado el *scaffold* base (`backend/`, `frontend/`, `.env.example`, `.github/workflows/ci.yml`, `.github/pull_request_template.md`) — commit `b7af8f6`.
  - Cerrada `specs/002-turnos-aforo.md` (solo backend + BD) con las decisiones de horarios por defecto personalizables, estado `ABIERTO`/`CERRADO` y consulta pública `GET /api/turnos`.
  - `BE-002` implementado por OpenCode (`task_c9ca5082a375` y ajuste `task_689a8e492d69`): migración `V2__create_turnos.sql`, paquete `es.chapuzonbarrio.turnos` (`Turno` con `@Version`, `TurnoRepository`, `TurnoService` con `ocuparPlazas`/`liberarPlazas`, `TurnoController`, `TurnoExceptionHandler` con mensaje genérico `409` ante excepciones técnicas), apertura pública de `GET /api/turnos` en `SecurityConfig`, y suites `TurnoServiceTest` (19), `TurnoWebSecurityTest` (16) y `TurnoIT` (compilado para CI/Docker).
- **Siguiente paso:** Confirmar commit atómico de `BE-002` y abrir `specs/003-bonos.md`.

## Decisiones tomadas
- **ADR-0001 (`docs/adr/0001-control-concurrencia-aforo.md`):** Bloqueo optimista con `@Version` en JPA sobre `Turno` y respuesta `409 Conflict` ante colisión, reforzado con `CHECK` de aforo en PostgreSQL.
- **ADR-0002 (`docs/adr/0002-validacion-qr-firmado.md`):** Entradas emitidas como tokens QR compactos firmados con HMAC-SHA256; validación criptográfica sin estado y control anti-replay/cancelación en PostgreSQL al registrar el acceso.
- **ADR-0003 (`docs/adr/0003-autenticacion-jwt-roles.md`):** Autenticación *stateless* con JWT (`JWT_SECRETO`, `Authorization: Bearer <token>`) y autorización en Spring Security por rol (`VECINO`, `TAQUILLERO`).
- **Cierre de `specs/001-auth-roles.md`:** Expiración del JWT fijada en 3 horas (`10800` s) sin *refresh tokens*, almacenamiento del JWT en `sessionStorage` en Angular, y endpoint público `POST /api/auth/register` exclusivo para rol fijo `VECINO` asignado en backend.
- **Cierre de `specs/002-turnos-aforo.md` (solo backend + BD):** Horarios por defecto (`10:00–14:30` `MANANA`, `15:30–20:30` `TARDE`) personalizables opcionalmente al crear el turno; estado `ABIERTO`/`CERRADO` gestionable por `TAQUILLERO` (un turno `CERRADO` rechaza nuevas ocupaciones con `409 Conflict`, pero permite liberar plazas); consulta pública `GET /api/turnos?fecha=YYYY-MM-DD`.
- **Orden de construcción acordado:** Completar toda la lógica backend + BD (`002-turnos`, `003-bonos`, `004-reservas-qr`) antes de diseñar e implementar los nuevos módulos en frontend.

## Contratos acordados
- **Feature `auth` (`specs/001-auth-roles.md`):**
  - `POST /api/auth/login` -> `200 OK` (JWT con `exp = iat + 3h` + `{ id, email, nombre, rol }`), `400 Bad Request` (validación), `401 Unauthorized` (credenciales inválidas).
  - `POST /api/auth/register` -> `201 Created` (JWT con `exp = iat + 3h` y rol fijo `VECINO` + `{ id, email, nombre, rol }`), `400 Bad Request` (validación), `409 Conflict` (email ya registrado).
  - `GET /api/auth/me` -> `200 OK` (perfil sin hash), `401 Unauthorized` (sin token o token inválido/expirado).
  - Roles: `VECINO` y `TAQUILLERO` (`403 Forbidden` en acceso cruzado).
  - Almacenamiento en frontend Angular: `sessionStorage`.
  - Usuarios demo: `vecino@demo.es` (`VECINO`) y `taquillero@demo.es` (`TAQUILLERO`) con contraseña `Demo1234!`.
  - Variables de entorno: `DATABASE_URL` y `JWT_SECRETO` (>= 32 bytes).
- **Feature `turnos` (`specs/002-turnos-aforo.md`):**
  - `GET /api/turnos?fecha=YYYY-MM-DD` (público) -> `200 OK` lista ordenada por franja (`MANANA`, `TARDE`) con `{ id, fecha, franja, horaInicio, horaFin, aforoMaximo, plazasOcupadas, plazasLibres, estado }`; `400 Bad Request` si falta o es inválida `fecha`.
  - `POST /api/taquillero/turnos` (`TAQUILLERO`) -> `201 Created`, `400 Bad Request`, `409 Conflict` (duplicado `(fecha, franja)`).
  - `PATCH /api/taquillero/turnos/{id}/aforo` (`TAQUILLERO`) -> `200 OK`, `400 Bad Request`, `404 Not Found`, `409 Conflict` (nuevo aforo `< plazasOcupadas` o colisión optimista).
  - `PATCH /api/taquillero/turnos/{id}/estado` (`TAQUILLERO`) -> `200 OK`, `400 Bad Request`, `404 Not Found`.
  - Dominio interno: `TurnoService.ocuparPlazas(turnoId, cantidad)` y `liberarPlazas(turnoId, cantidad)` con `@Version` + `CHECK` SQL (`409 Conflict` si turno `CERRADO`, sin plazas suficientes o colisión optimista).

## Tests ejecutados
- **Fase verde backend `001-auth-roles` (`.\mvnw.cmd test-compile test`):**
  - Compilación (`test-compile`): OK (incluye `AuthIT` y `DatabaseContainerIT`).
  - Ejecución (`test`): `Tests run: 21, Failures: 0, Errors: 0, Skipped: 0` (`AuthServiceTest` 6/6, `AuthWebSecurityTest` 11/11, `JwtServiceTest` 3/3, `ChapuzonBarrioSmokeTest` 1/1).
  - Prueba de sabotaje verificada (4 mutaciones temporales revertidas): mínimo de 32 bytes en `JwtService`, asignación fija de `Rol.VECINO` en `register`, verificación `passwordEncoder.matches` en `login`, y restricción `hasRole("TAQUILLERO")` en `SecurityConfig`; todas hicieron fallar los tests correspondientes.
- **Backend integración (`./mvnw verify` / `DatabaseContainerIT`, `AuthIT`, `TurnoIT`):** compilado localmente, pendiente de ejecución en CI (o en local con Docker Desktop arrancado).
- **Fase verde backend `002-turnos-aforo` (`.\mvnw.cmd test-compile test`):**
  - Compilación (`test-compile`): OK (incluye `TurnoIT` en `target/test-classes`).
  - Ejecución (`test`): `Tests run: 56, Failures: 0, Errors: 0, Skipped: 0` (`auth` 21 + `TurnoServiceTest` 19 + `TurnoWebSecurityTest` 16).
  - Sabotajes verificados y revertidos por OpenCode (4): permitir ocupar en turno `CERRADO`, permitir aforo `< plazasOcupadas`, abrir `/api/taquillero/**` con `permitAll` e invertir validación horaria.
- **Frontend (`npx ng test --watch=false` y `npm run build`):** `22/22` tests en verde en 6 suites (`AppComponent`, `AuthService`, `authInterceptor`, `auth.guards`, `LoginComponent`, `RegisterComponent`), build de producción completado (`main` 259.48 kB, `styles` 5.59 kB) y prueba de sabotaje verificada por OpenCode (quitar hidratación en `roleGuard` falló 2 tests; forzar login a `/vecino` falló el test de redirección de `TAQUILLERO`).

## Dudas abiertas pendientes de confirmación
### Sobre próximas specs de dominio
1. Regla de caducidad de bonos (fecha fija de fin de temporada o N días desde la compra) y quién puede emitirlos (vecino con pago simulado o solo `TAQUILLERO`).
2. Si un vecino puede reservar entradas sin bono ("pagado en taquilla") además del canje con bono.
3. Qué ocurre con las reservas activas si el taquillero cierra un turno (`CERRADO`).
