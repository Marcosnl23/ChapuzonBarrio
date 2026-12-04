# Spec: Autenticación JWT y autorización por roles

## Objetivo
Permitir que vecinos y taquilleros se autentiquen ante la API REST y asegurar que cada operación quede restringida exclusivamente a su rol (`VECINO` o `TAQUILLERO`).

## Alcance
- Exponer `POST /api/auth/login` con `email` y `password`; si las credenciales son válidas, devolver un JWT firmado (`HS256`) con expiración de 3 horas (`10800` segundos) junto con el perfil básico del usuario (`id`, `email`, `nombre`, `rol`).
- Exponer `POST /api/auth/register` para auto-registro público de vecinos (`nombre`, `email`, `password` de al menos 8 caracteres); asigna siempre el rol fijo `VECINO` en el backend (ignorando cualquier rol enviado en la petición), valida la entrada, almacena el hash BCrypt, rechaza emails duplicados con `409 Conflict` y devuelve `201 Created` con el JWT y el perfil básico (`id`, `email`, `nombre`, `rol`).
- Persistir las contraseñas únicamente como hash BCrypt, sin almacenar ni exponer contraseñas en texto plano.
- Validar el token de la cabecera `Authorization: Bearer <token>` en cada petición protegida usando Spring Security en modo `SessionCreationPolicy.STATELESS`.
- Exponer `GET /api/auth/me` para que un usuario autenticado obtenga su perfil actual sin exponer el hash de contraseña.
- Aplicar control de acceso por rol en el backend (`VECINO`, `TAQUILLERO`), devolviendo `401 Unauthorized` ante ausencia, invalidez o caducidad del token o credenciales erróneas, y `403 Forbidden` cuando el rol autenticado no tiene permiso sobre el recurso.
- Proveer un *seed* reproducible para entorno local y demo con los usuarios definidos en `README.md`: `vecino@demo.es` (`VECINO`) y `taquillero@demo.es` (`TAQUILLERO`), ambos con contraseña `Demo1234!`.

## Fuera de alcance
- Login social u OAuth2 con terceros.
- Recuperación o restablecimiento de contraseña por email o SMS.
- Autenticación multifactor (MFA / 2FA).
- Panel CRUD de administración o gestión de usuarios.
- Lista negra de tokens o revocación anticipada en Redis.
- *Refresh tokens* (al expirar el JWT a las 3 horas el usuario vuelve a autenticarse).
- Auto-registro con rol `TAQUILLERO` o asignación de rol desde el cliente.

## Criterios de aceptación
1. Dado el usuario `vecino@demo.es` registrado con contraseña `Demo1234!` y rol `VECINO`, cuando envía `POST /api/auth/login` con sus credenciales válidas, entonces recibe `200 OK` con un JWT válido cuyas claims incluyen `sub`, `role` igual a `VECINO`, `iat` y `exp` igual a `iat + 3 horas` (`10800` segundos), además de su perfil sin contraseña.
2. Dado el usuario `taquillero@demo.es` registrado con contraseña `Demo1234!` y rol `TAQUILLERO`, cuando envía `POST /api/auth/login` con sus credenciales válidas, entonces recibe `200 OK` con un JWT válido con `role` igual a `TAQUILLERO`.
3. Dado un email inexistente (`noexiste@demo.es`) o una contraseña incorrecta para un usuario existente, cuando se envía `POST /api/auth/login`, entonces recibe `401 Unauthorized` con un mensaje genérico que no revele si el email existe o no.
4. Dado un payload de `POST /api/auth/login` con `email` vacío o sin formato válido, o con `password` vacía o nula, cuando se envía la petición, entonces recibe `400 Bad Request`.
5. Dado un usuario autenticado con un JWT válido y vigente, cuando solicita `GET /api/auth/me`, entonces recibe `200 OK` con `id`, `email`, `nombre` y `rol`, sin incluir el hash de la contraseña.
6. Dado un endpoint protegido (como `GET /api/auth/me`), cuando se invoca sin cabecera `Authorization` o sin prefijo `Bearer `, entonces recibe `401 Unauthorized`.
7. Dado un endpoint protegido, cuando se invoca con un JWT malformado, con la firma alterada o con `exp` expirado, entonces recibe `401 Unauthorized`.
8. Dado un usuario autenticado con rol `VECINO` intentando acceder a una ruta reservada a `TAQUILLERO` (y viceversa, un `TAQUILLERO` intentando acceder a una ruta exclusiva de `VECINO`), cuando realiza la petición, entonces recibe `403 Forbidden`.
9. Dado un usuario persistido en PostgreSQL (incluido el *seed* demo), cuando se inspecciona la columna de contraseña en base de datos, entonces contiene un hash BCrypt válido (`$2a$` / `$2b$` / `$2y$`) y nunca la contraseña en texto plano.
10. Dado un registro válido en `POST /api/auth/register` con `nombre`, un `email` nuevo y `password` de al menos 8 caracteres, cuando se envía la petición, entonces recibe `201 Created` con un JWT válido (`role` igual a `VECINO`, `exp` igual a `iat + 3 horas`) y el perfil sin contraseña, y la contraseña queda persistida en PostgreSQL como hash BCrypt.
11. Dado un `email` ya existente en base de datos (como `vecino@demo.es`), cuando se envía a `POST /api/auth/register`, entonces recibe `409 Conflict` sin modificar el usuario existente.
12. Dado un payload en `POST /api/auth/register` con `nombre` vacío, `email` inválido o `password` menor de 8 caracteres, cuando se envía la petición, entonces recibe `400 Bad Request`.
13. Dado un payload en `POST /api/auth/register` que intenta enviar el rol `TAQUILLERO`, cuando se procesa el registro, entonces el backend asigna siempre el rol `VECINO` (ignora cualquier rol recibido) y el token resultante recibe `403 Forbidden` al intentar acceder a rutas exclusivas de `TAQUILLERO`.

## Restricciones
- Stack obligatorio: Java 21, Spring Boot 3.4.x, Spring Security *stateless* y PostgreSQL.
- Código organizado dentro del paquete de *feature* `auth`.
- El secreto de firma JWT se lee exclusivamente desde la variable de entorno `JWT_SECRETO`, debe tener al menos 32 bytes (256 bits) para HS256 y la aplicación debe fallar al arrancar si falta o no alcanza la longitud mínima.
- Todos los tests de aceptación deben seguir la convención de nombres `deberia_<comportamiento_esperado>`.
- Expiración fija del JWT de 3 horas (`10800` segundos) sin *refresh tokens*.
- En el frontend Angular el JWT se almacena en `sessionStorage` y no se duplican reglas de autorización ni se validan permisos fuera de lo que impone el backend.

## Decisiones abiertas
- Ninguna pendiente; decisiones cerradas para implementar.
