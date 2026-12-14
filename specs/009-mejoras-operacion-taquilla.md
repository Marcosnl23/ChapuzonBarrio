# 009 — Mejoras de operación en taquilla

## Objetivo

Mejorar la operativa diaria del rol `TAQUILLERO` con tres capacidades acotadas que agilizan el control de aforo y la gestión de puerta sin añadir funcionalidades fuera de alcance:

1. Resumen operativo de la jornada de hoy en la cabecera del panel de taquilla.
2. Indicadores visuales de aforo crítico (`>= 85%`) y aforo completo (`100%`).
3. Exportación CSV segura del listado de asistentes de una jornada.

## Requisitos funcionales

### A. Backend (`backend/src/main/java/es/chapuzonbarrio/`)
- **`GET /api/taquillero/jornadas/{id}/asistentes.csv`** (solo rol `TAQUILLERO`):
  - Reutiliza la consulta de asistentes de la jornada (`ReservaService.listarAsistentesJornada(id)`).
  - Devuelve `200 OK` con `Content-Type: text/csv; charset=UTF-8` y cabecera `Content-Disposition: attachment; filename="asistentes-jornada-<fecha>.csv"`.
  - Cabecera CSV: `reserva_id,titular,email,plazas,estado,origen,modalidad_pago`.
  - Escapado RFC 4180 (comillas dobles, comas y saltos de línea) y neutralización de inyección de fórmulas CSV (prefijando `'` cuando un campo textual comienza por `=`, `+`, `-` o `@`).
  - Devuelve `404 Not Found` si la jornada no existe, `409 Conflict` si la jornada no tiene asistentes y `401`/`403` si el usuario no es `TAQUILLERO`.

### B. Frontend (`frontend/src/app/`)
- **Resumen operativo de hoy (`TaquilleroResumenHoyComponent`):**
  - Integrado en `TaquilleroHomeComponent` sobre las pestañas.
  - Consulta la jornada de hoy (`GET /api/jornadas?fecha=<hoy>`) y sus asistentes (`GET /api/taquillero/jornadas/{id}/asistentes`).
  - Muestra KPIs con `tabular-nums`: ocupación (`%` + `ui-aforo-bar`), dentro (validadas), por llegar (activas), ventas en taquilla y plazas libres, con botón «Actualizar».
  - Muestra estado vacío claro si hoy no existe jornada publicada.
- **Alertas de aforo crítico (`>= 85%`) y completo (`100%`):**
  - En `TaquilleroResumenHoyComponent` y en cada tarjeta de `TaquilleroJornadasTabComponent`:
    - Si `aforoMaximo > 0` y `plazasOcupadas >= aforoMaximo` (`100%`): badge/aviso `error` («Aforo completo»).
    - Si `aforoMaximo > 0` y `(plazasOcupadas / aforoMaximo) >= 0.85` (`>= 85%` y `< 100%`): badge/aviso `warning` («Aforo crítico»).
- **Exportación CSV desde «Control de puerta» (`TaquilleroJornadasTabComponent`):**
  - Botón «Exportar CSV» dentro del diálogo «Control de puerta» que llama a `GET /api/taquillero/jornadas/{id}/asistentes.csv` (`responseType: 'blob'`) y dispara la descarga de `asistentes-jornada-<fecha>.csv`, mostrando estado de carga y errores en `errorControl`. Si la jornada no tiene asistentes, el botón permanece deshabilitado.

## Criterios de aceptación

1. Dado un `TAQUILLERO` autenticado y una jornada existente con asistentes, cuando solicita `GET /api/taquillero/jornadas/{id}/asistentes.csv`, entonces recibe `200 OK` (`text/csv; charset=UTF-8`), cabecera `Content-Disposition` con `asistentes-jornada-<fecha>.csv`, filas correctamente escapadas según RFC 4180 y prefijos de fórmula (`=`, `+`, `-`, `@`) neutralizados con `'`.
2. Dado un `VECINO` o un cliente anónimo, cuando solicita `GET /api/taquillero/jornadas/{id}/asistentes.csv`, entonces recibe `403 Forbidden` o `401 Unauthorized`; si la jornada no existe (como `TAQUILLERO`), recibe `404 Not Found`.
3. Dado un `TAQUILLERO` en `/taquillero`, cuando existe jornada hoy, entonces visualiza el resumen operativo de hoy con sus KPIs y puede refrescarlo manualmente; si no existe jornada hoy, visualiza un aviso de estado vacío.
4. Dado una jornada con ocupación `>= 85%` y `< 100%`, entonces se muestra el indicador «Aforo crítico»; si alcanza `100%`, se muestra «Aforo completo».
5. Dado el diálogo «Control de puerta» abierto en `TaquilleroJornadasTabComponent`, cuando el `TAQUILLERO` pulsa «Exportar CSV», entonces se invoca `GET /api/taquillero/jornadas/{id}/asistentes.csv` y se descarga el fichero CSV correspondiente.
