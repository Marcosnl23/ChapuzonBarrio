# ADR-0001: Usar bloqueo optimista (@Version) para el control de aforo por turno

| Campo | Valor |
|---|---|
| Estado | Aceptada |
| Fecha | 2026-12-04 |
| Decisores | Marcos |

## Contexto

La piscina municipal opera con dos turnos diarios (mañana y tarde), cada uno con un aforo máximo configurable. Las plazas pueden consumirse de forma simultánea desde reservas web de vecinos y desde ventas o registros en taquilla.

Si dos peticiones leen el mismo número de plazas disponibles antes de confirmar la operación, ambas podrían validarse en memoria y confirmar la reserva, provocando *overbooking* sobre las últimas plazas de un turno. Se necesita garantizar la consistencia estricta del aforo sin degradar el rendimiento de lectura ni bloquear innecesariamente el pool de conexiones de PostgreSQL en Supabase.

## Decisión

Se usará bloqueo optimista mediante una columna `version` (`@Version` en JPA) en la entidad `Turno`. Ante una colisión concurrente de escritura, JPA lanzará `ObjectOptimisticLockingFailureException` y la API responderá con `409 Conflict`, respaldado por una restricción `CHECK` de aforo en PostgreSQL como última línea de defensa.

## Alternativas consideradas

### Alternativa 1: Bloqueo pesimista (`SELECT ... FOR UPDATE` o bloqueo de tabla)

- **Ventajas:** serializa el acceso a la fila del turno desde el inicio de la transacción y evita fallos optimistas bajo contención extrema.
- **Inconvenientes:** retiene bloqueos de fila durante toda la transacción, introduce riesgo de *deadlocks* al combinar la actualización del turno con el descuento de usos en un bono, y penaliza el aprovechamiento del pool de conexiones en entornos gestionados como Supabase/PgBouncer.
- **Por qué se descartó:** la contención real por un mismo turno es moderada en el dominio de una piscina municipal y el coste de mantener bloqueos abiertos no compensa frente a un control optimista.

### Alternativa 2: Validación solo en memoria (`synchronized` o semáforos en JVM)

- **Ventajas:** implementación rápida sin modificar el esquema de base de datos.
- **Inconvenientes:** no protege si existen varias réplicas del backend, pierde su estado en cada reinicio y queda fuera de la atomicidad transaccional de PostgreSQL ante errores o *rollbacks*.
- **Por qué se descartó:** rompe la arquitectura *stateless* del servicio y no garantiza la invariante de aforo en producción.

## Consecuencias

**Positivas:**

- Impide el *overbooking* concurrente apoyándose en el motor transaccional de PostgreSQL sin retener *locks* durante toda la transacción.
- Mantiene lecturas rápidas para consultar disponibilidad de turnos sin contención.
- Permite verificar el comportamiento de forma determinista mediante un test de integración concurrente contra PostgreSQL real (Testcontainers).

**Negativas o riesgos asumidos:**

- Bajo contención alta sobre un mismo turno, un usuario puede recibir `409 Conflict` aunque todavía queden plazas libres tras la operación ganadora, obligando al cliente a reintentar o refrescar disponibilidad.
- Exige mantener la columna `version` en el esquema y un manejador global de excepciones que traduzca la colisión de versión a `409 Conflict`.

## Cómo defender esta decisión en una entrevista

El bloqueo optimista encaja porque en una reserva de piscina las lecturas de aforo superan con creces a las escrituras simultáneas sobre el mismo registro, por lo que asumir que las colisiones son excepcionales evita retener bloqueos en PostgreSQL y mantiene saludable el pool de conexiones. Hibernate genera un `UPDATE turno SET plazas_ocupadas = ?, version = version + 1 WHERE id = ? AND version = ?`; si otro hilo actualizó antes la fila, 0 filas se ven afectadas y la transacción falla de forma atómica devolviendo `409 Conflict`. Como defensa en profundidad, una restricción `CHECK (plazas_ocupadas >= 0 AND plazas_ocupadas <= aforo_maximo)` en PostgreSQL impide que cualquier bug o acceso directo corrompa el aforo, y todo queda demostrado con un test concurrente en Testcontainers disparando hilos simultáneos sobre la última plaza.
