# Spec: Precios configurables y confirmación de compra (010)

## Objetivo
Mostrar precios de entradas y bonos, y exigir confirmación explícita antes de comprar/emitir/reservar/vender. Precios configurables en backend; snapshot persistido en la operación.

## Alcance
- **Precios (regla de negocio, confirmada):**
  - Entrada: **3,00 €/plaza** de lunes a viernes; **4,50 €/plaza** sábado y domingo. Tarifa según la **fecha de la jornada** (no hay tarifa especial de festivos).
  - Bono 10 baños: **20,00 €** (fijo, no depende del día).
  - Bono 20 baños: **35,00 €** (fijo).
  - Compra/pago simulado (sin pasarela real).
- **Backend (fuente de verdad):**
  - Config `app.precios` (céntimos, env): `entrada-entre-semana-centimos`, `entrada-fin-semana-centimos`, `bono-diez-centimos`, `bono-veinte-centimos`.
  - Migración `V6__add_precios_bonos_reservas.sql` (no modifica V1–V5): añade `precio_centimos` (bonos) e `importe_centimos` (reservas), `NOT NULL`, `CHECK >= 0`, backfill determinista (bono por tipo; reserva PAGADO_TAQUILLA = `plazas*300` legacy, BONO = 0).
  - Snapshot al crear: bono guarda su precio; reserva PAGADO_TAQUILLA guarda `plazas * precioEntrada(fecha jornada)`; reserva BONO guarda `0`.
  - El cliente **no** envía precios.
  - `GET /api/precios` (público): devuelve los 4 precios configurados.
  - `JornadaResponse` incluye `precioEntradaCentimos` calculado por backend según fecha.
  - `BonoResponse` incluye `precioCentimos`; `ReservaResponse` incluye `importeCentimos`.
- **Frontend:**
  - Muestra precios en flujos de bono/entrada y en resumen.
  - Confirmación obligatoria (diálogo) antes del POST en los 4 flujos: vecino compra bono, vecino confirma reserva, taquillero emite bono, taquillero registra venta.
  - Reserva con bono: confirma descuento de usos (0 €). Reserva/venta pagada en taquilla: confirma total.
  - Sin duplicar regla de cálculo de tarifa (usa valores de API).

## Fuera de alcance
- Pasarela de pago real / Bizum / tarjeta.
- Descuentos, cupones, IVA desglosado, facturación.
- Tarifas por festivo o temporada especial.
- Edición de precios desde UI.

## Criterios de aceptación
1. Dado `GET /api/precios`, cuando se consulta, entonces devuelve 200 con los 4 precios en céntimos configurados.
2. Dado una jornada en día laborable (lun-vie), cuando se obtiene/lista, entonces `precioEntradaCentimos` = precio entre semana; dado sábado/domingo, entonces = precio fin de semana.
3. Dado un vecino compra bono DIEZ/VEINTE, cuando confirma, entonces el bono creado tiene `precioCentimos` snapshot correcto (2000/3500 por defecto) y el cliente no puede fijar precio.
4. Dado venta taquilla o reserva PAGADO_TAQUILLA de N plazas, cuando se confirma, entonces la reserva guarda `importeCentimos = N * precioEntrada(fecha jornada)` (según día laborable/finde).
5. Dado reserva con bono, cuando se confirma, entonces guarda `importeCentimos = 0` y descuenta usos.
6. Dados los 4 flujos UI (vecino bono, vecino reserva, taquillero bono, taquillero venta), cuando el usuario pulsa la acción, entonces se muestra diálogo de confirmación con resumen/precio y no se llama al servicio hasta confirmar; al cancelar no hay llamada.
7. Dado V6 aplicada sobre esquema previo, entonces columnas existen con CHECK >= 0 y filas previas quedan backfilleadas.

## Restricciones
- No modificar migraciones V1–V5.
- Java 21 / Spring Boot 3.4.x / Angular 19 standalone+signals.
- Tests `deberia_*`; prueba de sabotaje.
- No secrets en repo.

## Decisiones abiertas
- Ninguna (valores confirmados por usuario).
