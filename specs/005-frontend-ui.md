# Spec: Frontend completo y sistema de componentes estilo shadcn (`005-frontend-ui`)

## Objetivo

Diseñar e implementar el frontend completo de ChapuzónBarrio en Angular 19 con Tailwind CSS v4 y un catálogo estandarizado de componentes propios estilo shadcn/ui (`src/app/shared/ui/*`), cubriendo acceso (`001`), consulta pública y gestión de turnos (`002`), bonos de baños (`003`), reservas, cancelación y validación QR (`004`), siguiendo la dirección visual definida en `DESIGN.md` y `PRODUCT.md`.

## Alcance

### 1. Base técnica y librería estandarizada de componentes
- Instalar y configurar **Tailwind CSS v4** en `frontend/` con los tokens semánticos definidos en `DESIGN.md` (`@theme inline` + variables CSS en `frontend/src/styles.css`).
- Instalar **`lucide-angular`** (iconografía única) y **`qrcode`** + `@types/qrcode` (renderizado SVG/DataURL del `tokenQr` en cliente).
- Estandarizar los primitivos UI en `frontend/src/app/shared/ui/`:
  - `ui-button` (`primary`, `secondary`, `outline`, `ghost`, `destructive`; `sm`, `md`, `lg`, `icon`; estado `loading`)
  - `ui-input` y `ui-field` (variantes `default` y `pill`, icono líder, etiqueta visible y error enlazado con `aria-describedby`)
  - `ui-badge` (`open`, `warning`, `closed`, `neutral`, `info`, modo `overlay`)
  - `ui-card` (sombras multicapa `better-ui`, `border: 1px solid transparent`, radios concéntricos)
  - `ui-tabs` (pestañas subrayadas estilo Img 3, accesibles por teclado)
  - `ui-dialog` (modal accesible con focus trap y `overscroll-behavior: contain`)
  - `ui-alert` (`error`, `warning`, `success`, `info`)
  - `ui-aforo-bar` (barra de ocupación con `tabular-nums`)
  - `ui-plazas-stepper` (selector `1..4` con botones `44x44px`)
  - `ui-skeleton` (`card`, `row`, `kpi`, `qr`)
- Organizar los módulos de negocio por *feature* bajo `frontend/src/app/`: `auth/`, `turnos/`, `vecino/`, `taquillero/`, `shared/ui/`, `shared/patterns/`.

### 2. Mapa de rutas y navegación

| Ruta | Guard / Acceso | Propósito |
|---|---|---|
| `/turnos` | Pública (`GET /api/turnos`) | Consulta pública de turnos por fecha sin login; al pulsar «Reservar» redirige a `/login` (conservando `returnUrl` o fecha/turno seleccionado). |
| `/login` | Pública (redirige si ya hay sesión activa) | Acceso split-card (Img 1) con cuentas demo clicables (`vecino@demo.es` y `taquillero@demo.es`, `Demo1234!`). |
| `/register` | Pública | Registro público de `VECINO` split-card (Img 1) con `nombre`, `email`, `password`. |
| `/vecino` | `roleGuard('VECINO')` | Shell Vecino con pestañas subrayadas (Img 3): `Turnos`, `Mis reservas` y `Mis bonos`. |
| `/vecino/turnos/:id` | `roleGuard('VECINO')` | Vista detalle de turno (Img 3) + flujo directo de reserva (`1..4` plazas, con bono activo o pago en taquilla). |
| `/taquillero` | `roleGuard('TAQUILLERO')` | Shell Taquillero con pestañas subrayadas (Img 3): `Turnos y aforo`, `Taquilla`, `Validar QR` y `Bonos`. |
| `/` | Redirección inteligente | Si hay sesión activa -> `/vecino` o `/taquillero` según rol; si no -> `/turnos` (o acceso directo a `/login` desde navbar). |

> Nota de compatibilidad con `specs/001-auth-roles.md`: los tests existentes de `auth.guards`, `auth.service`, `auth.interceptor`, `LoginComponent` y `RegisterComponent` se preservan y amplían; el JWT sigue en `sessionStorage` sin duplicar autorización en cliente.

### 3. Arquitectura de pantallas (traducción de Img 1–3)

#### A. Acceso y Registro (`/login`, `/register`) — Referencia Img 1
```text
+-------------------------------------------------------------------+
|  [Fondo fotográfico de piscina suavizado + velo agua translúcido] |
|                                                                   |
|    +---------------------------+-----------------------------+    |
|    | [rounded-2xl photo]       |                             |    |
|    |  [Logo ChapuzónBarrio]    |  Accede a ChapuzónBarrio    |    |
|    |                           |  Reserva turno y entra con  |    |
|    |  Bienvenido a             |  tu QR sin hacer cola.      |    |
|    |  ChapuzónBarrio           |                             |    |
|    |  Tu piscina municipal,    |  [ui-alert error si 401]    |    |
|    |  sin colas ni cartulinas. |                             |    |
|    |                           |  Correo electrónico         |    |
|    |  · Aforo real por turno   |  ( @  vecino@demo.es      ) |    |
|    |  · Bonos de 10 y 20 baños |  Contraseña                 |    |
|    |                           |  ( *  ••••••••            ) |    |
|    |                           |                             |    |
|    |                           |  [       Entrar        ]    |    |
|    |                           |                             |    |
|    |                           |  Acceso rápido demo:        |    |
|    |                           |  [Vecino demo] [Taquillero] |    |
|    |                           |                             |    |
|    |                           |  ¿Sin cuenta? Crear cuenta  |    |
|    |                           |  Ver turnos de hoy ->       |    |
|    +---------------------------+-----------------------------+    |
+-------------------------------------------------------------------+
```
- **En `/register`:** misma tarjeta split con campos `Nombre`, `Correo electrónico` y `Contraseña` (mínimo 8 caracteres como pista informativa; validación definitiva en backend). Sin OAuth Google ni checkbox legal inventado.
- **En `/login`:** los botones `Vecino demo` y `Taquillero demo` rellenan las credenciales demo (`vecino@demo.es` / `taquillero@demo.es` + `Demo1234!`) para facilitar pruebas y evaluación según `docs/ficha.md`.

#### B. Catálogo de Turnos (`/turnos` y tab `Turnos` de `/vecino`) — Referencia Img 2
```text
+-------------------------------------------------------------------+
| [Logo ChapuzónBarrio]  [ Fecha: Hoy 15 jul v ]   [Res][Bon][User] |
+-------------------------------------------------------------------+
| [Turnos]   [Mis reservas (2)]   [Mis bonos (1)]       (si Vecino) |
+-------------------------------------------------------------------+
|  (Hoy)  (Mañana)  (Jue)  (Vie)  (Sáb)  (Dom)  | (Mañana) (Tarde) |
+-------------------------------------------------------------------+
|  Turnos disponibles · Miércoles 15 de julio         [Cambiar día] |
|                                                                   |
|  +-----------------------------+  +-----------------------------+ |
|  | [Foto piscina mañana]       |  | [Foto piscina tarde]        | |
|  | [● Abierto]                 |  | [● Últimas plazas]          | |
|  |                             |  |                             | |
|  | Turno de mañana             |  | Turno de tarde              | |
|  | 🕒 10:00 – 14:30            |  | 🕒 15:30 – 20:30            | |
|  | 👥 58 / 100 ocupadas        |  | 👥 88 / 100 ocupadas        | |
|  | [===========-------] 42 lib |  | [================--] 12 lib | |
|  |                             |  |                             | |
|  | 42 plazas libres [Reservar] |  | 12 plazas libres [Reservar] | |
|  +-----------------------------+  +-----------------------------+ |
+-------------------------------------------------------------------+
```
- **Reglas de estado visual del turno:**
  - `estado === 'CERRADO'` -> badge `closed` («Cerrado»), botón deshabilitado.
  - `plazasLibres === 0` -> badge `closed` («Completo»), botón deshabilitado.
  - `plazasLibres / aforoMaximo <= 0.2` -> badge `warning` («Últimas plazas»).
  - Resto -> badge `open` («Abierto»).
- **Estado vacío (`[]`):** si no existen turnos publicados para la fecha elegida, muestra tarjeta limpia con mensaje «No hay turnos publicados para esta fecha» y botones rápidos «Ver hoy» / «Día siguiente».

#### C. Detalle de Turno y Reserva (`/vecino/turnos/:id`) — Referencia Img 3
```text
+-------------------------------------------------------------------+
| Turnos / Miércoles 15 de julio / Turno de mañana                  |
|                                                                   |
| Turno de mañana · 15 de julio                      42 / 100       |
| ● Abierto · 10:00 – 14:30                         plazas libres   |
|                                                                   |
| +---------------------------------------------------------------+ |
| |               [Foto principal piscina 16:9]                   | |
| +---------------------------------------------------------------+ |
| [Miniatura 1] [Miniatura 2] [Miniatura 3] [Miniatura 4]           |
|                                                                   |
| +-------------------------------+ +-----------------------------+ |
| | Condiciones del turno         | | Reservar en este turno      | |
| | · Máximo 4 plazas por vecino  | |                             | |
| | · 1 reserva activa por turno  | | Plazas:  [ - ]  2  [ + ]    | |
| | · Cancelación gratuita con    | |                             | |
| |   >= 2 horas de antelación    | | Modalidad de acceso:        | |
| |                               | | (o) Usar bono activo        | |
| |                               | |     [Bono 10 baños · 7 lib] | |
| |                               | | ( ) Pago en taquilla (sim.) | |
| |                               | |                             | |
| |                               | | [ Confirmar reserva (2) ]   | |
| +-------------------------------+ +-----------------------------+ |
+-------------------------------------------------------------------+
```
- Al confirmar `POST /api/vecino/reservas` (`201 Created`): abre inmediatamente `ui-dialog` con `QrPassCardComponent` (QR renderizado + código copiable + enlace «Ir a mis reservas»).
- Si el vecino no tiene bonos activos con saldo suficiente, mantiene la opción `Pago en taquilla (simulado)` seleccionable y muestra enlace directo «Comprar bono de 10 o 20 baños».
- Errores `409 Conflict` (reserva duplicada en ese turno, sin plazas, turno cerrado o bono sin saldo/caducado) se muestran en `ui-alert` dentro de la tarjeta de reserva sin perder el contexto, recargando el aforo actual del turno.

#### D. Mis Reservas y Pase QR (`/vecino` -> tab `Mis reservas`)
- Lista ordenada exactamente como la devuelve `GET /api/vecino/reservas` (`creadoEn DESC, id DESC`), separando visualmente reservas `ACTIVA` arriba y el historial (`VALIDADA`, `CANCELADA`) debajo mediante filtro pill (`Todas`, `Activas`, `Historial`).
- Cada tarjeta muestra: fecha y franja del turno, plazas, modalidad (`Bono #ID` o `Pago en taquilla`), badge de estado (`Activa`, `Validada`, `Cancelada`) y acciones:
  - **`Ver código QR`:** abre `QrPassCardComponent` con QR grande de alto contraste (`#0F2933` sobre `#FFFFFF`, *quiet zone* generosa para escaneo al sol), `tokenQr` en `JetBrains Mono` y botón `Copiar código`.
  - **`Cancelar reserva`** (solo en `ACTIVA`): abre diálogo de confirmación explicando claramente la regla de las 2 horas (`>= 2 h` recupera bono y libera plazas; `< 2 h` cancela sin reembolso) y, tras `POST /api/vecino/reservas/{id}/cancelar`, muestra banner con el resultado real (`reembolsado = true` o `false`) devuelto por el backend.

#### E. Mis Bonos (`/vecino` -> tab `Mis bonos`)
- Encabezado con resumen de baños disponibles totales (suma de `usosRestantes` en bonos `ACTIVO`, en `tabular-nums`) y dos tarjetas de adquisición simulada (`Bono 10 baños` y `Bono 20 baños`, especificando «Compra simulada · validez 90 días · sin cobro real»).
- Listado de bonos devueltos por `GET /api/vecino/bonos` (orden `fechaCaducidad ASC, id ASC`): tipo (`10 baños` / `20 baños`), badge (`Activo`, `Agotado`, `Caducado`), barra de usos restantes (`7 / 10 usos`), fecha de compra y fecha de caducidad.

#### F. Panel Taquillero (`/taquillero`, 4 pestañas subrayadas estilo Img 3)
1. **Tab `Turnos y aforo`:**
   - Selector de fecha + tarjetas de `MANANA` y `TARDE` con aforo en tiempo real (`plazasOcupadas / aforoMaximo`, `plazasLibres`, `ui-aforo-bar`).
   - Botón `Crear turno` (abre `ui-dialog` con fecha, franja `MANANA`/`TARDE`, `aforoMaximo` y horarios opcionales con defaults `10:00–14:30` / `15:30–20:30` -> `POST /api/taquillero/turnos`).
   - Acciones inline por turno: `Ajustar aforo` (`PATCH /api/taquillero/turnos/{id}/aforo`) y interruptor/botón `Cerrar turno` / `Reabrir turno` (`PATCH /api/taquillero/turnos/{id}/estado`, aclarando que cerrar mantiene válidas las reservas existentes).
2. **Tab `Taquilla` (venta presencial):**
   - Selector de turno `ABIERTO` de la fecha seleccionada + `ui-plazas-stepper` (`1..4`) + CTA `Registrar venta en taquilla` (`POST /api/taquillero/ventas`).
   - Al completar (`201 Created`): muestra inmediatamente el pase `QrPassCardComponent` listo para imprimir/mostrar o copiar y actualiza el contador de plazas libres.
3. **Tab `Validar QR` (control en puerta):**
   - `QrValidatorPanelComponent`: campo `tokenQr` con foco automático + botón `Validar acceso` (`POST /api/taquillero/accesos/validar`) + botón `Escanear con cámara` (`BarcodeDetector` nativo con fallback informativo si el navegador no soporta cámara/API).
   - Resultado de alto contraste inmediato:
     - `200 OK`: tarjeta verde (`Acceso permitido`, reserva `#id`, turno, `N plazas`, hora de validación `validadaEn`).
     - `400` / `404` / `409`: tarjeta roja (`Acceso denegado`, motivo claro: firma inválida, reserva inexistente, ya validada anteriormente o cancelada) + botón `Limpiar y escanear siguiente`.
4. **Tab `Bonos` (emisión y consulta por vecino):**
   - Buscador por correo (`emailVecino` -> `GET /api/taquillero/bonos?emailVecino=...`) con estado vacío/404 claro y listado de bonos del vecino.
   - Panel/diálogo `Emitir bono presencial` (`emailVecino`, `DIEZ_BANOS` | `VEINTE_BANOS` -> `POST /api/taquillero/bonos`), mostrando el nuevo bono en la lista tras `201 Created` y manejando `404` (usuario inexistente) y `409` (no es `VECINO`).

### 4. Contratos HTTP y gestión de errores (100% alineados con `001`–`004`)
- No se inventa ningún endpoint ni campo adicional en backend.
- Servicios Angular dedicados por *feature* con tipado estricto:
  - `AuthService` (existente en `src/app/auth/`)
  - `TurnosService` (`src/app/turnos/turnos.service.ts`)
  - `BonosService` (`src/app/bonos/bonos.service.ts` o dentro de `shared/api` / `vecino`+`taquillero` — preferible `src/app/bonos/` y `src/app/reservas/` espejo de los paquetes backend!)
  - `ReservasService` (`src/app/reservas/reservas.service.ts`)
- Mapeo de errores HTTP:
  - `401 Unauthorized` -> limpiar sesión si el token expiró y redirigir a `/login` con aviso «Tu sesión ha caducado. Vuelve a entrar.»
  - `403 Forbidden` -> mensaje claro sin exponer detalles técnicos.
  - `409 Conflict` / `400 Bad Request` / `404 Not Found` -> mostrar el `error` saneado del backend en `ui-alert` y refrescar el recurso afectado si hubo colisión de aforo/bono.

### 5. Activos fotográficos y créditos
- Directorio servido como estático en `angular.json`: `frontend/public/images/`:
  - `pool-auth-hero.jpg` (piscina soleada exterior para Auth Img 1)
  - `pool-turno-manana.jpg` (agua luminosa de mañana para card `MANANA`)
  - `pool-turno-tarde.jpg` (piscina con luz cálida de tarde para card `TARDE`)
  - `pool-gallery-1.jpg`, `pool-gallery-2.jpg`, `pool-gallery-3.jpg` (miniaturas en detalle Img 3)
- Todas las imágenes usan `loading="lazy"` (excepto hero/LCP con `fetchpriority="high"`), `alt` descriptivo, `outline: 1px solid oklch(0 0 0 / 0.1); outline-offset: -1px;` y un fallback degradado azul-agua limpio si falla la carga.
- Una única línea discreta de crédito de fotografías en el footer global (sin pies de foto bajo cada imagen).

## Fuera de alcance

- Cambios en backend (`backend/`) o base de datos (`V1`..`V4`).
- Modificación de `docs/adr/`.
- Modo oscuro (Dark Mode).
- Login con Google/OAuth2, pasarela de pago real, cursos, hamacas, bar/cafetería, valoraciones con estrellas o notificaciones SMS/WhatsApp.
- Librerías pesadas de escaneo QR con cámara de terceros (solo `BarcodeDetector` nativo + entrada manual/pistola).

## Criterios de aceptación

1. **Sistema de diseño y primitivos:** Tailwind CSS v4 está configurado con todos los tokens de `DESIGN.md`; los primitivos `ui-button`, `ui-input`, `ui-badge`, `ui-card`, `ui-tabs`, `ui-dialog`, `ui-alert`, `ui-aforo-bar`, `ui-plazas-stepper` y `ui-skeleton` existen en `src/app/shared/ui/` y se reutilizan de forma consistente en Auth, Turnos, Vecino y Taquillero.
2. **Auth split-card (`001`):** `/login` y `/register` renderizan la tarjeta split fotográfica sin botón Google; los accesos demo rellenan las credenciales demo en `/login`; login y registro siguen guardando el JWT en `sessionStorage` y redirigiendo según rol (`VECINO` -> `/vecino`, `TAQUILLERO` -> `/taquillero`).
3. **Consulta pública de turnos (`002`):** `/turnos` carga `GET /api/turnos?fecha=YYYY-MM-DD` sin cabecera `Authorization`, muestra estado (`Abierto`/`Últimas plazas`/`Completo`/`Cerrado`) y plazas libres reales, maneja lista vacía y redirige a `/login` al pulsar «Reservar» sin sesión.
4. **Reserva y QR de vecino (`004`):** en `/vecino` y `/vecino/turnos/:id`, un `VECINO` selecciona entre `1` y `4` plazas, elige un bono `ACTIVO` propio o «Pago en taquilla», envía `POST /api/vecino/reservas`, visualiza el QR renderizado en cliente y copia su `tokenQr`; si el backend responde `409 Conflict`, muestra la alerta sin perder el formulario y recarga el aforo.
5. **Cancelación con ventana de 2 horas (`004`):** en `Mis reservas`, el vecino puede cancelar una reserva `ACTIVA` previa confirmación, invocando `POST /api/vecino/reservas/{id}/cancelar` y mostrando si `reembolsado` fue `true` o `false` según respuesta del backend (sin calcular ni suplantar la decisión del backend).
6. **Bonos de vecino (`003`):** en `Mis bonos`, el vecino consulta `GET /api/vecino/bonos` con estado (`ACTIVO`/`AGOTADO`/`CADUCADO`) y saldo, y puede adquirir un bono simulado de 10 o 20 baños (`POST /api/vecino/bonos`) actualizando la lista inmediatamente.
7. **Gestión de turnos en Taquilla (`002`):** en `/taquillero` -> `Turnos y aforo`, el `TAQUILLERO` crea turnos (`POST /api/taquillero/turnos`), ajusta `aforoMaximo` (`PATCH .../aforo`) y alterna `ABIERTO`/`CERRADO` (`PATCH .../estado`), mostrando `409 Conflict` cuando corresponde (duplicado o aforo `< plazasOcupadas`).
8. **Venta presencial y bonos en Taquilla (`003`, `004`):** en `/taquillero`, el taquillero registra ventas presenciales (`POST /api/taquillero/ventas`) obteniendo el QR al instante, y consulta/emite bonos para un vecino por email (`GET/POST /api/taquillero/bonos`) manejando `404` y `409`.
9. **Validación QR en puerta (`004`):** en `/taquillero` -> `Validar QR`, el taquillero valida un `tokenQr` manualmente o mediante cámara (`BarcodeDetector` cuando exista soporte, con fallback explícito), llamando a `POST /api/taquillero/accesos/validar` y mostrando veredicto claro para `200`, `400`, `404` y `409`.
10. **Calidad, tests y verificación:** toda la suite Vitest (`npx ng test --watch=false`) con convención `deberia_<comportamiento_esperado>` y el build de producción (`npm run build`) pasan en verde; las pruebas de sabotaje en servicios/componentes demuestran que los tests detectan fallos reales; cero overflow horizontal en `320px`, `390px`, `768px`, `1024px` y `1440px`.

## Restricciones

- Mantener Angular `19.2.x`, Node `22 LTS` y Vitest sin cambiar versiones base.
- Componentes 100% standalone con signals (sin NgModules nuevos).
- Seguir estrictamente `DESIGN.md` (Light Mode exclusivo, sin violeta/lavanda, radios concéntricos `better-ui`, `outline-black/10` en imágenes, `border: 1px solid transparent` en tarjetas con sombra ring, `lucide-angular` con `strokeWidth` acoplado y `currentColor`).
- No duplicar reglas de negocio del backend en el frontend.
- Nombres de tests en formato `deberia_<comportamiento_esperado>`.

## Plan de tareas sugerido para el Ejecutor (cuando el usuario apruebe)

1. **`FE-005A` (Base Tailwind v4 + Design System + Primitivos shadcn):** instalar Tailwind v4, `lucide-angular`, `qrcode`; configurar tokens en `styles.css`, activos fotográficos en `public/images/` y librería `src/app/shared/ui/*` + tests unitarios de primitivos.
2. **`FE-005B` (Auth split-card + Shell + Turnos públicos):** rediseñar `LoginComponent` y `RegisterComponent` (Img 1), implementar `AppNavbarComponent`, `QuickFilterStripComponent`, `TurnoCardComponent`, `TurnosService` y ruta pública `/turnos` (Img 2) + tests.
3. **`FE-005C` (Portal Vecino completo):** tabs `Turnos`, `Mis reservas` y `Mis bonos`, vista detalle `/vecino/turnos/:id` (Img 3), `BonosService`, `ReservasService`, `QrPassCardComponent` y cancelación con feedback de `reembolsado` + tests.
4. **`FE-005D` (Panel Taquillero completo):** tabs `Turnos y aforo`, `Taquilla`, `Validar QR` (`QrValidatorPanelComponent` con fallback `BarcodeDetector`) y `Bonos` + tests + build de producción + verificación visual/responsive y prueba de sabotaje.

## Decisiones abiertas

- Pendiente de aprobación explícita del usuario sobre `PRODUCT.md`, `DESIGN.md` y esta especificación `specs/005-frontend-ui.md` antes de iniciar `FE-005A`.
