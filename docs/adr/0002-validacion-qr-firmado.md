# ADR-0002: Emitir entradas como tokens QR firmados con HMAC-SHA256 validables sin estado

| Campo | Valor |
|---|---|
| Estado | Aceptada |
| Fecha | 2026-12-04 |
| Decisores | Marcos |

## Contexto

En el acceso a la piscina se forman colas cuando el taquillero debe comprobar manualmente reservas, identidades y cartulinas físicas de abono para grupos de hasta 4 personas. Se requiere un comprobante digital mostrable en el móvil del vecino que el taquillero pueda validar en puerta de forma rápida y fiable.

Los identificadores simples o secuenciales son fáciles de adivinar o falsificar, y validar tokens ilegítimos contra la base de datos en cada escaneo genera carga evitable. La solución debe funcionar dentro del backend Spring Boot sin añadir servicios externos ni infraestructura de clave pública compleja.

## Decisión

Cada reserva confirmada emitirá una entrada como token QR compacto con el payload mínimo necesario (identificador de reserva, turno, fecha y número de plazas) firmado con HMAC-SHA256 mediante un secreto de entorno. El backend validará criptográficamente la integridad y autenticidad del token sin estado antes de consultar o actualizar la base de datos para comprobar cancelaciones y registrar el acceso único (*anti-replay*).

## Alternativas consideradas

### Alternativa 1: Códigos numéricos secuenciales o aleatorios simples (`RES-000123`)

- **Ventajas:** formato corto, fácil de leer o teclear manualmente y sencillo de generar.
- **Inconvenientes:** los códigos secuenciales son predecibles y enumerables; cualquier código manipulado o inventado obliga a consultar la base de datos para descartarlo y no aporta prueba de autenticidad por sí mismo.
- **Por qué se descartó:** facilita intentos de falsificación y acopla toda validación inicial a una lectura previa en base de datos.

### Alternativa 2: Firma asimétrica (RSA o Ed25519)

- **Ventajas:** permite que terceros verifiquen la firma usando solo la clave pública sin poseer la clave privada de emisión.
- **Inconvenientes:** produce firmas más largas (QR más densos y difíciles de escanear en pantallas con poca luz o brillo bajo) y exige gestión y distribución de pares de claves cuando el único emisor y validador es la propia API de ChapuzónBarrio.
- **Por qué se descartó:** añade complejidad criptográfica y densidad innecesaria en el QR sin existir verificadores externos desacoplados.

## Consecuencias

**Positivas:**

- Cualquier alteración de plazas, turno o identificador invalida la firma HMAC y se rechaza al instante sin consultar PostgreSQL.
- QR compacto de lectura rápida en puerta con coste computacional mínimo.
- Sin dependencias externas ni gestión de certificados X.509.

**Negativas o riesgos asumidos:**

- El secreto HMAC debe protegerse estrictamente en variables de entorno y su rotación invalida tokens emitidos previamente si no se soporta verificación con clave anterior.
- La firma criptográfica por sí sola demuestra autenticidad, pero evitar el doble uso (*replay*) y rechazar entradas canceladas sigue requiriendo comprobar y marcar el estado de la reserva en base de datos al registrar el acceso.

## Cómo defender esta decisión en una entrevista

Elegimos HMAC-SHA256 frente a códigos secuenciales para garantizar integridad y autenticidad del comprobante antes de tocar la base de datos, rechazando falsificaciones en memoria mediante comparación en tiempo constante (`MessageDigest.isEqual`) para evitar ataques de temporización. Se descartó firma asimétrica porque en nuestra arquitectura el mismo backend emite y valida el QR, de modo que un secreto simétrico produce un token más corto y escaneable sin mantener infraestructura PKI. Además, es clave matizar con honestidad el límite del enfoque *stateless*: la firma valida que el QR es auténtico y no ha sido manipulado sin ir a base de datos, pero confirmar si la reserva fue cancelada o impedir que dos personas entren con una captura del mismo QR exige marcar el acceso en PostgreSQL.
