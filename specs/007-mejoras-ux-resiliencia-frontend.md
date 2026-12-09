# Spec: Mejoras de UX, refactorización y resiliencia offline en frontend (`007-mejoras-ux-resiliencia-frontend`)

## Objetivo

Eliminar duplicación de componentes y controles en el portal vecino y taquilla, mostrar contexto completo de cada turno en reservas y pases QR, incorporar programación semanal de turnos, control de puerta con validación sin QR, selección FEFO de bonos, aviso previo orientativo de la ventana de 2 horas y descarga/caché offline del pase QR.

## Alcance

### A. Limpieza y alineación con backend `006`
- **Reutilización y deduplicación en Portales:**
  - Refactorizar `VecinoHomeComponent` para reutilizar `<app-quick-filter-strip />` y `<app-turno-card />` en lugar de duplicar sus plantillas inline.
  - Eliminar los botones redundantes de «Cerrar sesión» en `VecinoHomeComponent` y `TaquilleroHomeComponent` (la barra global `<app-navbar />` ya ofrece el cierre de sesión único en toda la app).
- **Contexto real de turno y carga directa:**
  - Actualizar modelos TypeScript (`ReservaResponse`, `ValidacionQrResponse`, `CrearReservaVecinoRequest`, `CrearTurnosLoteRequest`, `TurnosLoteResponse`, `AsistentesTurnoResponse`) con los campos exactos de `specs/006-mejoras-dominio-y-operacion-backend.md`.
  - Mostrar fecha formateada, franja (`Turno de mañana` / `Turno de tarde`) y horario (`horaInicio – horaFin`) en tarjetas de `VecinoReservasTabComponent`, en `QrPassCardComponent` y en el veredicto de `QrValidatorPanelComponent`.
  - Añadir `TurnosService.obtenerPorId(id)` (`GET /api/turnos/{id}`) para que `VecinoTurnoDetailComponent` cargue cualquier turno directamente al recargar o entrar por enlace profundo sin depender de `?fecha=`.

### B. Nuevas funcionalidades de frontend
- **F1 UI — Programar semana / lote en Taquilla (`TaquilleroTurnosTabComponent`):**
  - Botón secundario «Programar semana» junto a «Crear turno» que abre un `ui-dialog` con `fechaDesde`, `fechaHasta` (rango pre-rellenado de 7 días, máx. 14), `aforoManana`, `aforoTarde` y horarios opcionales.
  - Invoca `TurnosService.crearLote(...)` (`POST /api/taquillero/turnos/lote`), muestra resumen claro (`X turnos creados · Y ya existentes omitidos`) y recarga la fecha visible.
- **F2 UI — Control de puerta y validación de contingencia (`TaquilleroTurnosTabComponent`):**
  - Botón «Control de puerta» en cada tarjeta de turno que abre un `ui-dialog` conectado a `GET /api/taquillero/turnos/{id}/asistentes`.
  - Muestra 4 indicadores `tabular-nums`: `Dentro (validadas)`, `Por llegar (activas)`, `Ventas taquilla` y `Libres`.
  - Incluye buscador rápido en vivo por nombre o email del vecino y botón «Validar sin QR» en filas `ACTIVA` (`POST /api/taquillero/reservas/{id}/validar-contingencia`), actualizando contadores al instante tras `200 OK` o mostrando `409 Conflict` en `ui-alert`.
- **F3 UI — Bono FEFO recomendado e indicador orientativo de ventana 2h:**
  - En `VecinoTurnoDetailComponent`, si existen bonos `ACTIVO` con `usosRestantes >= plazas`, preseleccionar automáticamente el primero (el más próximo a caducar, FEFO) con badge «Recomendado · caduca antes» y permitir enviar `usarBonoAutomatico: true` o elegir otro bono manualmente.
  - En el diálogo de cancelación de `VecinoReservasTabComponent`, mostrar un aviso orientativo en tiempo real basado en `fecha` + `horaInicio` del turno (verde/info si faltan `>= 2 horas` o ámbar si faltan `< 2 horas`), aclarando que la confirmación definitiva corresponde al servidor.
- **F4 UI — Descarga PNG del QR y caché offline de pases activos:**
  - En `QrPassCardComponent`, añadir botón «Descargar PNG» que exporta el QR renderizado (`qrDataUrl()` o conversión limpia desde SVG) como `chapuzonbarrio-pase-<id>.png`.
  - En `ReservasService` / `VecinoReservasTabComponent`, cachear en `localStorage` bajo clave por usuario (`chapuzonbarrio.pases_activos.<usuarioId>`) las reservas `ACTIVA` más recientes al responder `GET /api/vecino/reservas`, y si ocurre un fallo de red (`status === 0`), mostrar esas tarjetas cacheadas con un `ui-alert tone="warning"` indicando «Sin conexión: mostrando tus últimos pases sincronizados». Al cerrar sesión (`AuthService.logout()`), limpiar la caché local del usuario para no filtrar pases entre cuentas en el mismo dispositivo.

## Fuera de alcance

- Modo oscuro, notificaciones push/Service Workers complejos de PWA o edición de `DESIGN.md`.
- Validación criptográfica del QR en el cliente.
- Duplicar en el frontend reglas de bloqueo por `409 Conflict`.

## Criterios de aceptación

1. Dado `VecinoHomeComponent` y `TaquilleroHomeComponent`, el cierre de sesión se realiza desde `<app-navbar />` sin botones duplicados dentro de las cabeceras de portal, y `VecinoHomeComponent` reutiliza `<app-quick-filter-strip />` y `<app-turno-card />`.
2. Dado una recarga directa en `/vecino/turnos/42` sin `history.state` ni `?fecha=`, `VecinoTurnoDetailComponent` invoca `GET /api/turnos/42` y renderiza el detalle completo del turno.
3. Dado una lista de reservas devuelta por el backend con `franja`, `horaInicio`, `horaFin` y `fecha`, `VecinoReservasTabComponent` y `QrPassCardComponent` muestran la franja legible («Turno de mañana · 10:00–14:30») en lugar de solo `Turno #id`.
4. Dado el diálogo «Programar semana» en Taquilla, al enviar un rango válido, llama a `POST /api/taquillero/turnos/lote`, muestra el conteo de creados y omitidos y refresca el listado.
5. Dado el diálogo «Control de puerta» de un turno en Taquilla, al pulsar «Validar sin QR» en una reserva `ACTIVA`, llama a `POST /api/taquillero/reservas/{id}/validar-contingencia`, cambia el estado de esa fila a `VALIDADA` y actualiza `Dentro` y `Por llegar`.
6. Dado un vecino con dos bonos activos compatibles, `VecinoTurnoDetailComponent` preselecciona automáticamente el bono que caduca antes con etiqueta «Recomendado · caduca antes».
7. Dado el diálogo de cancelación de una reserva activa en `VecinoReservasTabComponent`, muestra el aviso orientativo según falten `>= 2 h` o `< 2 h` respecto al inicio del turno y sigue mostrando el resultado real (`reembolsado`) devuelto por el backend tras confirmar.
8. Dado `QrPassCardComponent`, el botón «Descargar PNG» genera la descarga del pase; y si `GET /api/vecino/reservas` falla por error de red (`status === 0`) existiendo caché previa del mismo usuario en `localStorage`, se muestran los pases cacheados con el aviso offline (limpiándose al cerrar sesión).
9. Toda la suite Vitest (`npx ng test --watch=false`, convención `deberia_<comportamiento_esperado>`) y el build de producción (`npm run build`) finalizan sin errores ni warnings.

## Restricciones

- Mantener Angular 19.2 standalone + signals, Tailwind CSS v4 y todos los primitivos de `src/app/shared/ui/*` y reglas de `DESIGN.md`.
- Cero colores violeta/lavanda; mantener `tabular-nums`, radios concéntricos `better-ui`, `img-outline` y contraste Light Mode exterior.
- Nombres de tests en formato `deberia_<comportamiento_esperado>` + pruebas de sabotaje verificadas.

## Decisiones abiertas

- Ninguna pendiente; alcance cerrado para implementar tras confirmación del usuario.
