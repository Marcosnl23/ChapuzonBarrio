# ADR-0004: Reintento acotado sobre bloqueo optimista y consolidación por capas en backend

| Campo | Valor |
|---|---|
| Estado | Aceptada |
| Fecha | 2026-12-09 |
| Decisores | Marcos |

## Contexto

Con el sistema en operación concurrente, el bloqueo optimista puro (`@Version` en `Turno` según [ADR-0001](0001-control-concurrencia-aforo.md)) provoca que, si dos peticiones modifican el mismo turno en el mismo instante, la segunda reciba `409 Conflict` aunque tras la primera escritura todavía queden decenas de plazas libres. Esto genera fricción innecesaria en horas punta de reserva o venta en taquilla.

Por otro lado, tras consolidar las cuatro funcionalidades iniciales (`auth`, `turnos`, `bonos`, `reservas`), el backend pasó a una organización por capas técnicas (`controller`, `filter`, `model`, `repository`, `security`, `service`) manteniendo cuatro manejadores de excepciones separados que duplican la traducción HTTP de errores transversales (`400`, `409`).

## Decisión

1. **Reintento transaccional acotado sobre `@Version`:** ante `ObjectOptimisticLockingFailureException` o `OptimisticLockingFailureException` en la ocupación de plazas de un turno, la capa de servicio ejecutará hasta **3 intentos totales** en transacciones cortas independientes (`REQUIRES_NEW`). Si al releer el turno en el nuevo intento aún quedan plazas libres y el turno está `ABIERTO` y vigente, la operación se completa sin error; solo si el aforo se agotó, el turno cerró o persiste la colisión tras el tercer intento, se propaga `409 Conflict`.
2. **Estructura por capas con manejador global único:** el backend adopta los paquetes `controller`, `filter`, `model`, `repository`, `security` y `service` bajo `es.chapuzonbarrio`, consolidando los manejadores de excepciones REST en un único `GlobalExceptionHandler` dentro de `controller/`.

## Alternativas consideradas

### Alternativa 1: Cambiar el control de aforo a bloqueo pesimista (`SELECT ... FOR UPDATE`)

- **Ventajas:** serializa el acceso a la fila del turno y elimina colisiones optimistas entre peticiones simultáneas.
- **Inconvenientes:** mantiene bloqueos abiertos en PostgreSQL durante toda la transacción (incluyendo validación de bono e inserción de reserva) y empeora la contención de conexiones en Supabase/PgBouncer.
- **Por qué se descartó:** un reintento corto acotado mantiene las ventajas del bloqueo optimista sin introducir bloqueos pesimistas ni *deadlocks*.

### Alternativa 2: Delegar todo reintento en el cliente Angular

- **Ventajas:** evita lógica adicional en el backend.
- **Inconvenientes:** expone errores `409` falsos a usuarios finales aunque quede aforo, obliga a duplicar lógica de reintento entre Portal Vecino y Taquilla y empeora la experiencia móvil en la puerta.
- **Por qué se descartó:** resolver en servidor los choques transitorios cuando sobran plazas es más fiable y transparente para cualquier consumidor de la API.

### Alternativa 3: Mantener cuatro `*ExceptionHandler` acoplados por controlador

- **Ventajas:** ningún cambio en tests web existentes.
- **Inconvenientes:** cuadruplica reglas idénticas de validación (`MethodArgumentNotValidException`), parámetros inválidos y saneamiento de `409 Conflict`.
- **Por qué se descartó:** dentro del paquete común `controller/`, un único `GlobalExceptionHandler` elimina duplicación sin perder precisión en los códigos de estado.

## Consecuencias

**Positivas:**

- Reduce falsos `409 Conflict` bajo ráfagas concurrentes mientras queden plazas disponibles, manteniendo intacta la invariante de cero *overbooking*.
- Mantiene compatibilidad total con la restricción `CHECK` en PostgreSQL y con los tests concurrentes sobre la última plaza libre (donde solo 1 hilo triunfa y los demás reciben `409`).
- Simplifica el mantenimiento HTTP al centralizar el mapeo de excepciones en un solo punto.

**Negativas o riesgos asumidos:**

- Exige separar la transacción corta de intento de reserva (`REQUIRES_NEW` o `TransactionTemplate`) de la capa que orquesta el reintento para no reintentar sobre una sesión JPA marcada `rollback-only`.
- En caso de contención extrema persistente (> 3 choques seguidos), el cliente sigue recibiendo `409 Conflict` y debe refrescar el estado del turno.

## Cómo defender esta decisión en una entrevista

Esta decisión muestra evolución pragmática sobre el diseño original: conservamos el bloqueo optimista de `ADR-0001` como garantía de consistencia fuerte junto al `CHECK` de PostgreSQL, pero evitamos que la UX pague el coste de una colisión transitoria cuando sobra aforo añadiendo un reintento acotado (máximo 3 intentos en transacciones independientes `REQUIRES_NEW`) para nunca reciclar un `EntityManager` sucio tras `ObjectOptimisticLockingFailureException`. Al mismo tiempo, centralizar el mapeo HTTP en `GlobalExceptionHandler` elimina código repetido y garantiza respuestas `409` saneadas de forma uniforme en toda la API.
