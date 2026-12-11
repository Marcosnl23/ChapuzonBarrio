# ADR-0005: Adoptar jornada única diaria sin turnos partidos

| Campo | Valor |
|---|---|
| Estado | Aceptada |
| Fecha | 2026-12-10 |
| Decisores | Marcos |

## Contexto

En las versiones iniciales del sistema (`specs/002-turnos-aforo.md` a `007`), la piscina municipal dividía cada día en dos turnos fijos (`MANANA` de `10:00–14:30` y `TARDE` de `15:30–20:30`) gobernados por un enumerado `FranjaTurno` y unicidad `(fecha, franja)`.

Este diseño introduce fricciones operativas y de experiencia de usuario que no encajan con el uso real deseado:

- Obliga a desalojar la instalación a mediodía entre `14:30` y `15:30` aunque el bañista quiera pasar el día completo.
- Duplica la configuración en taquilla y las tarjetas por cada día cuando en pantalla solo hay dos bloques para una misma fecha.
- Acopla modelo, endpoints, filtros y lenguaje de la aplicación al concepto de turno y franja (`MANANA`/`TARDE`) cuando el objetivo del barrio es gestionar entradas por día completo con control estricto de aforo y acceso QR sin tornos físicos de salida.

## Decisión

Se eliminan por completo los turnos partidos (`FranjaTurno`) y se adopta un modelo de **jornada única diaria** (`UNIQUE (fecha)`, horario por defecto `10:00–20:30` personalizable por fecha), con renombrado integral del dominio a `Jornada`:

1. **Base de datos (`V5__migrar_turnos_a_jornadas.sql`):** consolidación no destructiva de las filas previas de `turnos` en `jornadas` (conservando 1 fila por fecha, priorizando `MANANA` y menor `id` para preservar las referencias y firmas QR existentes, ajustando `aforo_maximo = GREATEST(MAX(aforo_maximo), SUM(plazas_ocupadas))` para respetar el `CHECK` de aforo) y renombrado de `turno_id` a `jornada_id` en `reservas` sin alterar `V1`–`V4`.
2. **API REST y backend Java:** reemplazo de `/api/turnos` y `/api/taquillero/turnos` por `/api/jornadas` (con soporte de consulta por fecha exacta o rango `fechaDesde..fechaHasta` de hasta 31 días y detalle `/{id}`) y `/api/taquillero/jornadas` (alta individual, programación en lote de hasta 31 días con aforo único, ajuste de aforo/estado y control de puerta en `/asistentes`).
3. **Reglas de acceso y cancelación:** máximo 1 reserva `ACTIVA` por vecino y jornada (`1..4` plazas), cancelación gratuita con reembolso de bono y liberación de plazas hasta `2 horas` antes de `horaInicio` (apertura de la jornada), y validación QR HMAC-SHA256 de un solo uso con anti-replay estricto (`ADR-0002`, payload `v1:<reservaId>:<jornadaId>:<fechaISO>:<plazas>`). La reentrada física durante la jornada, si se ofrece, se controla en puerta fuera del sistema (pulsera o sello).
4. **Concurrencia:** se mantienen intactos el bloqueo optimista (`@Version`) + `CHECK` SQL (`ADR-0001`) y el reintento acotado en `REQUIRES_NEW` (`ADR-0004`) sobre la entidad `Jornada`.
5. **Frontend Angular:** migración a módulo `jornadas/`, rutas `/jornadas` y `/vecino/jornadas/:id`, rejilla pública y de vecino de **próximos 7 días** con filtro «Con plazas» y selector de fecha base, programación en lote de hasta 31 días y venta directa por fecha en taquilla sin selector de franja.

## Alternativas consideradas

### Alternativa 1: Franjas horarias flexibles configurables sin enum fijo

- **Ventajas:** permitiría combinar 1, 2 o 3 bloques variables por día (por ejemplo, añadir baño nocturno o jornada continua puntual) sin cambiar el esquema ante nuevos tramos.
- **Inconvenientes:** mantiene la complejidad de múltiples tarjetas por día, exige prohibir solapamientos horarios mediante restricciones `EXCLUDE USING gist` para no falsear el aforo máximo simultáneo de la piscina y conserva el concepto de turno que se quiere eliminar.
- **Por qué se descartó:** añade complejidad de dominio y UX sin resolver la necesidad principal de operar con entrada única de día completo.

### Alternativa 2: Aforo vivo en tiempo real con registro de entrada y salida (*check-in* / *check-out*)

- **Ventajas:** libera automáticamente una plaza en el instante en que un bañista abandona la piscina y evita cualquier límite de turno horario.
- **Inconvenientes:** rompe la garantía de plaza al reservar con antelación (el aforo futuro depende de salidas impredecibles), obliga a escanear el QR también al salir (un bañista que se marcha sin escanear bloquea la plaza todo el día) y complica la regla de cancelación previa de 2 horas.
- **Por qué se descartó:** sin tornos físicos de control de salida, un aforo basado en *check-out* deriva rápidamente en desajustes entre ocupación real y base de datos.

### Alternativa 3: Jornada diaria dividida por zonas o vasos independientes

- **Ventajas:** separa el aforo de calles de nado, vaso general y zona infantil dentro de la misma fecha.
- **Inconvenientes:** multiplica las combinaciones en reserva, QR, validación en puerta y taquilla presencial cuando la piscina municipal opera con recinto único y control de acceso único en la entrada.
- **Por qué se descartó:** introduce una subdivisión innecesaria para el recinto del barrio y aleja la experiencia del flujo directo de 1 pase por grupo y día.

## Consecuencias

**Positivas:**

- Simplifica radicalmente el dominio, la programación semanal/mensual (hasta 31 días) y la UX del vecino, que pasa de ver dos tarjetas repetitivas de un día a una rejilla clara de los próximos 7 días.
- Conserva sin cambios el formato criptográfico HMAC-SHA256 del QR (`ADR-0002`), la protección contra *overbooking* con `@Version` + `CHECK` (`ADR-0001`) y el reintento acotado (`ADR-0004`).
- El renombrado integral a `Jornada` elimina deuda conceptual y evita divergencias entre vocabulario de producto, API y código.

**Negativas o riesgos asumidos:**

- Menor rotación intradía: cada plaza reservada o vendida consume cupo para toda la jornada aunque el bañista solo acuda por la mañana o por la tarde.
- La ventana de cancelación gratuita (`>= 2 h` antes de `horaInicio`) cierra antes de la apertura de la piscina (por defecto a las `08:00`), sin posibilidad de liberar plaza para la tarde si alguien decide no ir a mediodía.
- La reentrada física durante la jornada queda fuera del QR (control manual con sello o pulsera en puerta) para no debilitar el anti-replay de un solo uso.
- Requiere ejecutar cuidadosamente la migración Flyway `V5` sobre Supabase para consolidar filas previas de `MANANA`/`TARDE` sin infringir restricciones `CHECK` ni romper la correspondencia con QRs ya emitidos.

## Cómo defender esta decisión en una entrevista

El cambio refleja cómo debe evolucionar un dominio cuando el modelo inicial introduce fricción operativa: pasamos de dos turnos artificiales a una jornada única diaria (`UNIQUE (fecha)`), manteniendo intactos los mecanismos críticos de ingeniería —bloqueo optimista `@Version` con reintento acotado y `CHECK` en PostgreSQL para evitar *overbooking*, y tokens QR HMAC-SHA256 de un solo uso verificables en tiempo constante—. Al mismo tiempo, diseñamos la migración `V5` de forma no destructiva priorizando la fila principal para conservar los identificadores de reservas ya firmadas en el QR y recalibrando el aforo consolidado para no violar las invariantes SQL en caliente.
