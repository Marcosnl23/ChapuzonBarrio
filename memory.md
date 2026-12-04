# Memoria de trabajo — ChapuzónBarrio

## Rama actual
- `feat/001-auth-roles`

## Estado actual
- **Fase:** `specs/001-auth-roles.md` completada (backend + frontend `FE-1` y `FE-2`; pendiente de confirmar commit atómico de `FE-2` y abrir PR a `main`).
- **Completado:**
  - Creados los 3 ADRs referenciados en `README.md` (`0001`, `0002`, `0003`) — commit `9bb4df6`.
  - Cerrada la primera especificación funcional `specs/001-auth-roles.md` (incluyendo `exp` de 3 horas sin *refresh tokens*, `sessionStorage` en Angular y auto-registro público para rol fijo `VECINO`).
  - Creado y confirmado el *scaffold* base (`backend/`, `frontend/`, `.env.example`, `.github/workflows/ci.yml`, `.github/pull_request_template.md`) — commit `b7af8f6`.
  - Backend de `specs/001-auth-roles.md` completado y commiteado (`64b9657`): migración `V1__create_usuarios.sql`, `DemoUsersSeeder`, lógica JWT/Security/Controller y 21/21 tests en verde + prueba de sabotaje.
  - `FE-1` implementado por OpenCode (`task_a0734c09012f`) y commiteado (`6af9762`): `frontend/src/app/auth/` (`auth.models.ts`, `auth.service.ts` con signals y `sessionStorage`, `auth.interceptor.ts`, `auth.guards.ts`), `authInterceptor` en `app.config.ts`, proxy `/api` en `frontend/proxy.conf.json` + `frontend/angular.json` y suite Vitest TDD (15/15 en verde).
  - `FE-2` implementado por OpenCode (`task_f500f3dfb09c`): hidratación de perfil en `roleGuard` vía `GET /api/auth/me`, rutas `/login`, `/register`, `/vecino` y `/taquillero` en `app.routes.ts`, componentes standalone (`LoginComponent`, `RegisterComponent`, `VecinoHomeComponent`, `TaquilleroHomeComponent`), shell y estilos accesibles (`AppComponent`, `styles.css`) aplicando `design-taste-frontend` + `impeccable`, y suite Vitest TDD (22/22 en verde).
- **Siguiente paso:** Confirmar el commit atómico de `FE-2` y preparar el PR de `feat/001-auth-roles` a `main` (el `git push` lo hace el usuario).

## Decisiones tomadas
- **ADR-0001 (`docs/adr/0001-control-concurrencia-aforo.md`):** Bloqueo optimista con `@Version` en JPA sobre `Turno` y respuesta `409 Conflict` ante colisión, reforzado con `CHECK` de aforo en PostgreSQL.
- **ADR-0002 (`docs/adr/0002-validacion-qr-firmado.md`):** Entradas emitidas como tokens QR compactos firmados con HMAC-SHA256; validación criptográfica sin estado y control anti-replay/cancelación en PostgreSQL al registrar el acceso.
- **ADR-0003 (`docs/adr/0003-autenticacion-jwt-roles.md`):** Autenticación *stateless* con JWT (`JWT_SECRETO`, `Authorization: Bearer <token>`) y autorización en Spring Security por rol (`VECINO`, `TAQUILLERO`).
- **Cierre de `specs/001-auth-roles.md`:** Expiración del JWT fijada en 3 horas (`10800` s) sin *refresh tokens*, almacenamiento del JWT en `sessionStorage` en Angular, y endpoint público `POST /api/auth/register` exclusivo para rol fijo `VECINO` asignado en backend.

## Contratos acordados
- **Feature `auth` (`specs/001-auth-roles.md`):**
  - `POST /api/auth/login` -> `200 OK` (JWT con `exp = iat + 3h` + `{ id, email, nombre, rol }`), `400 Bad Request` (validación), `401 Unauthorized` (credenciales inválidas).
  - `POST /api/auth/register` -> `201 Created` (JWT con `exp = iat + 3h` y rol fijo `VECINO` + `{ id, email, nombre, rol }`), `400 Bad Request` (validación), `409 Conflict` (email ya registrado).
  - `GET /api/auth/me` -> `200 OK` (perfil sin hash), `401 Unauthorized` (sin token o token inválido/expirado).
  - Roles: `VECINO` y `TAQUILLERO` (`403 Forbidden` en acceso cruzado).
  - Almacenamiento en frontend Angular: `sessionStorage`.
  - Usuarios demo: `vecino@demo.es` (`VECINO`) y `taquillero@demo.es` (`TAQUILLERO`) con contraseña `Demo1234!`.
  - Variables de entorno: `DATABASE_URL` y `JWT_SECRETO` (>= 32 bytes).

## Tests ejecutados
- **Fase verde backend `001-auth-roles` (`.\mvnw.cmd test-compile test`):**
  - Compilación (`test-compile`): OK (incluye `AuthIT` y `DatabaseContainerIT`).
  - Ejecución (`test`): `Tests run: 21, Failures: 0, Errors: 0, Skipped: 0` (`AuthServiceTest` 6/6, `AuthWebSecurityTest` 11/11, `JwtServiceTest` 3/3, `ChapuzonBarrioSmokeTest` 1/1).
  - Prueba de sabotaje verificada (4 mutaciones temporales revertidas): mínimo de 32 bytes en `JwtService`, asignación fija de `Rol.VECINO` en `register`, verificación `passwordEncoder.matches` en `login`, y restricción `hasRole("TAQUILLERO")` en `SecurityConfig`; todas hicieron fallar los tests correspondientes.
- **Backend integración (`./mvnw verify` / `DatabaseContainerIT`, `AuthIT`):** compilado localmente, pendiente de ejecución en CI (o en local con Docker Desktop arrancado).
- **Frontend (`npx ng test --watch=false` y `npm run build`):** `22/22` tests en verde en 6 suites (`AppComponent`, `AuthService`, `authInterceptor`, `auth.guards`, `LoginComponent`, `RegisterComponent`), build de producción completado (`main` 259.48 kB, `styles` 5.59 kB) y prueba de sabotaje verificada por OpenCode (quitar hidratación en `roleGuard` falló 2 tests; forzar login a `/vecino` falló el test de redirección de `TAQUILLERO`).

## Dudas abiertas pendientes de confirmación
### Sobre próximas specs de dominio
1. Horario exacto de turno mañana y turno tarde, y quién crea o configura los turnos diarios.
2. Regla de caducidad de bonos (fecha fija de fin de temporada o N días desde la compra) y quién puede emitirlos (vecino con pago simulado o solo `TAQUILLERO`).
3. Si un vecino puede reservar entradas sin bono ("pagado en taquilla") además del canje con bono.
4. Qué ocurre con las reservas activas si el taquillero o administrador cierra/cancela un turno.
