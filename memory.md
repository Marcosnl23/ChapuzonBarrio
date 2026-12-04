# Memoria de trabajo — ChapuzónBarrio

## Rama actual
- `Marcosnl23/sheepshead`

## Estado actual
- **Fase:** Documentación inicial, ADRs y primera spec funcional cerrada (`en curso`).
- **Completado:**
  - Creados los 3 ADRs referenciados en `README.md` (`0001`, `0002`, `0003`).
  - Cerrada la primera especificación funcional `specs/001-auth-roles.md` (incluyendo `exp` de 3 horas sin *refresh tokens*, `sessionStorage` en Angular y auto-registro público para rol fijo `VECINO`).
- **Siguiente paso:** Iniciar el *scaffold* base (`backend/`, `frontend/`, CI, `.env.example`) y escribir los primeros tests en rojo de `specs/001-auth-roles.md`.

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
- Ninguno todavía (aún no existe código en `backend/` ni `frontend/`).

## Dudas abiertas pendientes de confirmación
### Sobre próximas specs de dominio
1. Horario exacto de turno mañana y turno tarde, y quién crea o configura los turnos diarios.
2. Regla de caducidad de bonos (fecha fija de fin de temporada o N días desde la compra) y quién puede emitirlos (vecino con pago simulado o solo `TAQUILLERO`).
3. Si un vecino puede reservar entradas sin bono ("pagado en taquilla") además del canje con bono.
4. Qué ocurre con las reservas activas si el taquillero o administrador cierra/cancela un turno.
