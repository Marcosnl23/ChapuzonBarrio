# ADR-0006: Precios configurables con snapshot en céntimos

| Campo | Valor |
|---|---|
| Estado | Aceptada |
| Fecha | 2026-05-15 |
| Decisores | Usuario (producto) + agente (implementación) |

## Contexto

El sistema simulaba compras/emisiones/ventas sin importes. Se pide mostrar precio de entradas y bonos y confirmar antes de operar. La tarifa de entrada varía por tipo de día (laborable vs fin de semana); los bonos tienen precio fijo. La regla de negocio debe vivir en backend; el frontend no debe duplicarla.

## Decisión

- Precios configurados en backend (`app.precios.*`, céntimos, sobreescribibles por env): entrada laborable 300, entrada fin de semana 450, bono 10 2000, bono 20 3500.
- Tarifa de entrada calculada por backend según `fecha` de la jornada (`DayOfWeek.SATURDAY/SUNDAY` => fin de semana; resto laborable). Festivos sin tratamiento especial.
- Snapshot monetario persistido en BD: `bonos.precio_centimos` y `reservas.importe_centimos` (migración `V6`, sin tocar V1–V5). La reserva con bono registra importe 0; la pagada en taquilla registra `plazas * precioEntrada(fecha)`.
- El cliente no envía importes. API expone precios (`GET /api/precios`) y los incluye en respuestas (`JornadaResponse.precioEntradaCentimos`, `BonoResponse.precioCentimos`, `ReservaResponse.importeCentimos`).
- Confirmación explícita en UI antes de cada POST de compra/reserva/venta/emisión.

## Alternativas consideradas

### Alternativa 1: Calcular precio solo en frontend
- **Ventajas:** sin migración ni cambios de API.
- **Inconvenientes:** duplica regla de negocio, inconsistencia fácil, no queda rastro histórico.
- **Por qué se descartó:** viola regla del proyecto (backend fuente de verdad) y pierde snapshot.

### Alternativa 2: Precio por fila de jornada en BD
- **Ventajas:** precio editable por jornada.
- **Inconvenientes:** más superficie de admin y validación, no pedido.
- **Por qué se descartó:** YAGNI; basta política configurable + cálculo por día.

## Consecuencias

**Positivas:**
- Precio consistente y auditable por operación (snapshot).
- Regla de finde/laborable centralizada y testeable.
- UI clara: usuario ve importe y confirma antes de mutar.

**Negativas o riesgos asumidos:**
- Migración/backfill con supuesto legacy (300 cts/plaza) para reservas antiguas; aceptable en contexto demo.
- Festivos se cobran como día laborable/finde por calendario; requiere cambio futuro si se pide.
- Más campos en contratos; clientes antiguos deben tolerar campos nuevos.

## Cómo defender esta decisión en una entrevista

Separé “precio de catálogo” (config) de “precio cobrado” (snapshot en BD) para que cambios futuros de tarifa no reescriban histórico. Usé céntimos enteros para evitar errores de coma flotante. La regla finde/laborable está en backend y expuesta por API, así Angular solo renderiza; además la confirmación previa al POST evita mutaciones accidentales en un flujo que simula pago.
