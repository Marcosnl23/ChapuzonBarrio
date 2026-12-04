# ADR-0003: Usar autenticación stateless con JWT y autorización por rol (VECINO, TAQUILLERO)

| Campo | Valor |
|---|---|
| Estado | Aceptada |
| Fecha | 2026-12-04 |
| Decisores | Marcos |

## Contexto

ChapuzónBarrio separa el frontend SPA en Angular 19 y el backend REST en Spring Boot 3.4, pensados para desplegarse en orígenes independientes. El sistema distingue dos tipos de usuario con permisos incompatibles: `VECINO` (reserva, consulta de bonos e historial) y `TAQUILLERO` (venta en taquilla, gestión de aforo y validación de entradas QR en puerta).

El backend debe autenticar cada petición y hacer cumplir los permisos por rol sin mantener sesiones en memoria que compliquen el despliegue, los tests o el escalado horizontal.

## Decisión

Se usará autenticación *stateless* con JWT firmado mediante el secreto de entorno `JWT_SECRETO`, enviado en la cabecera `Authorization: Bearer <token>`, con claims mínimas (`sub`, `role`, `iat`, `exp`) y autorización declarativa en Spring Security para los roles `VECINO` y `TAQUILLERO`.

## Alternativas consideradas

### Alternativa 1: Sesiones en servidor con cookies (`JSESSIONID`)

- **Ventajas:** permite invalidar una sesión de forma inmediata en el servidor y evita exponer el token a JavaScript si se usa cookie `HttpOnly`.
- **Inconvenientes:** introduce estado en el servidor o obliga a añadir Redis como almacén de sesiones compartido, además de exigir configuración adicional de CSRF y políticas `SameSite`/`CORS` entre dominios distintos de SPA y API.
- **Por qué se descartó:** añade infraestructura y estado innecesarios para el alcance del proyecto y contradice el diseño *stateless* previsto en la arquitectura.

### Alternativa 2: Proveedor de identidad externo completo (OAuth2 / Supabase Auth)

- **Ventajas:** delega registro, recuperación de contraseñas y emisión de tokens en un servicio gestionado.
- **Inconvenientes:** acopla los tests de integración y el flujo de seguridad a un servicio externo y oculta la implementación directa de Spring Security con JWT prevista en el stack del proyecto.
- **Por qué se descartó:** reduce el control sobre los contratos y tests locales del backend y añade dependencia externa en la autenticación base.

## Consecuencias

**Positivas:**

- Backend completamente *stateless* (`SessionCreationPolicy.STATELESS`) sin almacén de sesiones en memoria ni Redis.
- Integración directa entre Spring Security y los interceptores/guardias de Angular.
- Contrato explícito y fácilmente verificable con tests automatizados (`401` sin token o token inválido, `403` por rol insuficiente).

**Negativas o riesgos asumidos:**

- Un JWT emitido sigue siendo válido hasta su expiración (`exp`), ya que no hay revocación inmediata en servidor.
- Exige configurar `JWT_SECRETO` con entropía suficiente (>= 256 bits para HS256) y no versionarlo nunca en el repositorio.
- Almacenar el token en el navegador requiere especial cuidado frente a XSS, mientras que las guardias de Angular solo cumplen función de UX y nunca sustituyen la autorización en el backend.

## Cómo defender esta decisión en una entrevista

JWT encaja de forma natural en una arquitectura SPA + API REST en dominios separados porque desacopla el estado de autenticación del servidor y elimina la necesidad de sesiones compartidas o Redis. A la vez, conviene reconocer sus trade-offs reales: frente a una sesión en servidor pierdes revocación instantánea hasta que vence `exp`, y si el token vive en almacenamiento del navegador el riesgo principal pasa de CSRF a XSS. En la aplicación, la autorización real reside exclusivamente en Spring Security por rol (`VECINO`, `TAQUILLERO`); las guardias en Angular solo evitan vistas inaccesibles al usuario. Para endurecerlo en producción bastaría usar *access tokens* de vida corta junto a *refresh tokens* rotatorios en cookie `HttpOnly` o delegar en un IdP OIDC.
