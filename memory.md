# Memoria de trabajo — ChapuzónBarrio

## Rama actual
- `feat/001-auth-roles`

## Estado actual
- **Fase:** Fase verde backend de `specs/001-auth-roles.md` (`terminada` en backend; pendiente de confirmación de commit y paso a frontend).
- **Completado:**
  - Creados los 3 ADRs referenciados en `README.md` (`0001`, `0002`, `0003`) — commit `9bb4df6`.
  - Cerrada la primera especificación funcional `specs/001-auth-roles.md` (incluyendo `exp` de 3 horas sin *refresh tokens*, `sessionStorage` en Angular y auto-registro público para rol fijo `VECINO`).
  - Creado y confirmado el *scaffold* base (`backend/`, `frontend/`, `.env.example`, `.github/workflows/ci.yml`, `.github/pull_request_template.md`) — commit `b7af8f6`.
  - Creados los contratos mínimos y la suite de tests en rojo de `specs/001-auth-roles.md` (criterios 1 a 13).
  - Implementada la migración `backend/src/main/resources/db/migration/V1__create_usuarios.sql`, `DemoUsersSeeder` (controlado por `app.demo-seed.enabled` / `DEMO_SEED_ENABLED`, `false` por defecto) y toda la lógica de `auth` (`JwtService`, `AuthService`, `JwtAuthenticationFilter`, `SecurityConfig`, `AuthController` con `@Valid`, `AuthExceptionHandler`, `LoginRequest`, `RegisterRequest`).
  - Añadido `AuthWebSecurityTest.RoleProbeController.class` al `@Import` de `AuthWebSecurityTest` (aprobado por el usuario para que `@WebMvcTest` registre el controlador auxiliar, sin modificar aserciones).
- **Siguiente paso:** Confirmar el commit atómico del backend de `auth` y pasar al frontend Angular de `specs/001-auth-roles.md`.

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
- **Frontend (`npx ng test --watch=false` y `npm run build`):** 1/1 en verde en Vitest (`AppComponent > deberia_renderizar_el_titulo_de_la_aplicacion`) y build de producción de Angular 19 completado sin errores.

## Dudas abiertas pendientes de confirmación
### Sobre próximas specs de dominio
1. Horario exacto de turno mañana y turno tarde, y quién crea o configura los turnos diarios.
2. Regla de caducidad de bonos (fecha fija de fin de temporada o N días desde la compra) y quién puede emitirlos (vecino con pago simulado o solo `TAQUILLERO`).
3. Si un vecino puede reservar entradas sin bono ("pagado en taquilla") además del canje con bono.
4. Qué ocurre con las reservas activas si el taquillero o administrador cierra/cancela un turno.
