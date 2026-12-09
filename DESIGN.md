---
name: ChapuzónBarrio
description: Sistema de diseño luminoso estilo shadcn en Angular 19 para la reserva de turnos, bonos y pases QR de la piscina municipal del barrio.
colors:
  primary: "#0B5D73"
  primary-hover: "#08485A"
  primary-soft: "#E4F2F6"
  background: "#F5F8FA"
  surface: "#FFFFFF"
  surface-subtle: "#EDF3F6"
  ink: "#0F2933"
  ink-muted: "#4A6572"
  border: "#D5E2E8"
  border-strong: "#94B0BC"
  success: "#059669"
  success-soft: "#ECFDF5"
  warning: "#B45309"
  warning-soft: "#FFFBEB"
  destructive: "#BE123C"
  destructive-soft: "#FFF1F2"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.01em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "28px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "12px 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.surface}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "12px 20px"
    height: "44px"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "12px 20px"
    height: "44px"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  input-pill:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "10px 16px"
    height: "44px"
  card-turno:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "10px"
  badge-open:
    backgroundColor: "{colors.success-soft}"
    textColor: "{colors.success}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  badge-warning:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.warning}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  badge-closed:
    backgroundColor: "{colors.destructive-soft}"
    textColor: "{colors.destructive}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

# Design System: ChapuzónBarrio

## Overview

**Creative North Star: "La Piscina al Sol"**

ChapuzónBarrio combina la disciplina modular de componentes estilo shadcn/ui con la claridad luminosa de las instalaciones deportivas al aire libre. El sistema está concebido en **Light Mode exclusivo** para garantizar lectura inmediata bajo luz solar directa, tanto en el móvil del vecino camino a la piscina como en la pantalla del taquillero en puerta.

La arquitectura visual toma las tres referencias acordadas y las destila a un lenguaje único y sin ruido: tarjeta split fotográfica en el acceso (Img 1), barra superior fija con filtros rápidos y rejilla de tarjetas de turno con fotografía real (Img 2), y cabeceras con pestañas subrayadas y lectura inmediata de aforo a la derecha (Img 3). Se descarta cualquier lienzo violeta o lavanda, así como adornos de marketplace ajenos al dominio (estrellas, reseñas o clubes ficticios).

**Key Characteristics:**
- Superficies blancas nítidas sobre un lienzo agua-gris muy ligero, con protagonismo para la fotografía de piscina y los contadores de plazas libres.
- Librería de primitivos estandarizados en Angular 19 + Tailwind CSS v4 (`frontend/src/app/shared/ui/*`) con API consistente de variantes, tamaños y estados accesibles.
- Radios concéntricos exactos, sombras multicapa para elevación y bordes solo donde aportan estructura o contraste de formulario.
- Cero duplicación de reglas de negocio: el diseño refleja los estados exactos devueltos por el backend (`ABIERTO`, `CERRADO`, `ACTIVO`, `AGOTADO`, `CADUCADO`, `ACTIVA`, `VALIDADA`, `CANCELADA`).

## Colors

Una paleta solar y municipal basada en azul piscina profundo, neutros fríos de alto contraste y semánticos reservados exclusivamente a la disponibilidad y a la validación de acceso.

### Primary
- **Agua Profunda (`primary`):** reservada para la acción principal de cada pantalla (`Entrar`, `Reservar plazas`, `Validar acceso`, `Crear turno`), pestaña activa y foco de teclado. Contraste `> 7.2:1` con texto blanco.
- **Agua Oscura (`primary-hover`):** estado `:hover` en punteros con capacidad hover y estado presionado de botones primarios.
- **Espuma Suave (`primary-soft`):** fondo de chips de filtro seleccionados, avatares iniciales y fondos de iconos circulares activos.

### Secondary
- **Verde Aforo (`success` / `success-soft`):** reservado a estados positivos verificados: turno `Abierto`, plazas cómodas (`> 20%`), bono `Activo` y validación QR concedida (`200 OK`).
- **Ámbar Alerta (`warning` / `warning-soft`):** alerta de pocas plazas (`<= 20%` libre) y aviso de cancelación fuera de ventana (`< 2 horas`, sin reembolso).
- **Carmesí Bloqueo (`destructive` / `destructive-soft`):** turno `Completo` o `Cerrado`, bono `Caducado`, reserva `Cancelada`, validación QR rechazada (`400`/`404`/`409`) y acciones destructivas (`Cancelar reserva`).

### Neutral
- **Lienzo Agua (`background`):** fondo global de la aplicación; evita el deslumbramiento del blanco puro en grandes áreas y separa las tarjetas elevadas sin recurrir a marcos lavanda.
- **Blanco Sol (`surface`):** tarjetas, barra superior, modales, inputs y pase QR.
- **Piedra Húmeda (`surface-subtle`):** contenedores secundarios internos (bloques de resumen de aforo, pills inactivas, esqueletos de carga y botones de icono en cabecera).
- **Tinta Profunda (`ink`):** titulares, números de aforo y texto principal (`> 13:1` sobre blanco).
- **Tinta Pizarra (`ink-muted`):** metadatos de horario, fechas secundarias, breadcrumbs y texto de ayuda (`> 5.6:1` sobre blanco).
- **Línea Cal (`border` / `border-strong`):** divisores de sección (`border`) y contornos de campos de formulario (`border-strong` garantiza contraste no textual `>= 3:1`).

### Named Rules
**The Sunlit Contrast Rule.** El color primario (`primary`) nunca ocupa más del 10–15% de la pantalla; se reserva para el CTA dominante y la señalización activa. Ningún texto informativo baja de `4.5:1` ni ningún borde de input baja de `3:1`.
**The No-Violet Rule.** Queda prohibido cualquier matiz violeta, índigo o lavanda en fondos, degradados, sombras o chips, aunque apareciera en los marcos de las capturas de referencia.

## Typography

**Display & Headline Font:** `Plus Jakarta Sans` (fallback `system-ui, -apple-system, sans-serif`)
**Body & UI Font:** `Plus Jakarta Sans` (misma familia para máxima cohesión y carga rápida en móvil)
**Code / QR Token Font:** `JetBrains Mono` (fallback `ui-monospace, SFMono-Regular, monospace`), exclusivamente para el código compacto `tokenQr` y el identificador de pase.

**Character:** Geométrica, limpia y con apertura generosa en los glifos para lectura rápida al sol. Evita adornos editoriales (serifs de alto contraste o etiquetas ALL-CAPS con tracking exagerado) y prioriza la escaneabilidad numérica en horarios y plazas.

### Hierarchy
- **Display** (`800`, `2.25rem` / `clamp(1.75rem, 3.2vw, 2.5rem)`, line-height `1.08`, tracking `-0.03em`): titular del panel fotográfico en Auth (`Bienvenido a ChapuzónBarrio`) y nombre del turno en la vista detalle (Img 3).
- **Headline** (`700`, `1.5rem`, line-height `1.2`, tracking `-0.025em`): encabezados de vista (`Turnos disponibles`, `Mis reservas`, `Panel de taquilla`, `Accede a tu cuenta`).
- **Title** (`700`, `1.0625rem`, line-height `1.3`, tracking `-0.015em`): título de cada tarjeta de turno (`Turno de mañana · 10:00–14:30`), título de tarjeta de bono y encabezados de diálogo.
- **Body** (`400`, `0.9375rem` / `15px`, line-height `1.5`, longitud máxima `65ch`): descripciones, avisos de ventana de cancelación, mensajes de error y estados vacíos.
- **Label** (`600`, `0.8125rem` / `13px`, line-height `1.25`): etiquetas de formulario en *sentence case* (nunca todo mayúsculas), badges de estado, pestañas y texto de botones.
- **Mono** (`500`, `0.8125rem`, line-height `1.4`): código `tokenQr` truncado/copiable y referencia `#RES-104`.

### Named Rules
**The Tabular Figures Rule.** Todo contador de aforo (`42/100`), horario (`10:00–14:30`), saldo de bono (`7/10 baños`) y cuenta atrás aplica `font-variant-numeric: tabular-nums` para evitar saltos horizontales al actualizar datos.
**The Sentence-Case Rule.** Las etiquetas de botones, badges, chips y campos se escriben en *sentence case* («Reservar plazas», «Turno de mañana», «Usos restantes»). Quedan prohibidos los encabezados en mayúsculas sostenidas como «SIGN UP NOW».

## Layout

Sistema fluido centrado en operación (`Operate` mode) con márgenes simétricos y jerarquía clara entre navegación, filtros y contenido accionable.

- **Contenedor principal:** `max-width: 1200px`, centrado con padding lateral adaptable (`16px` en móvil `< 640px`, `24px` en tablet `640px–1023px`, `32px` en escritorio `>= 1024px`).
- **Auth split-card (Img 1):** centrado vertical y horizontal sobre fondo fotográfico difuminado (`backdrop-blur`), ancho máximo `960px`, rejilla de 2 columnas iguales (`1fr 1fr`) en `>= 900px` que colapsa a 1 columna en móvil (banner compacto fotográfico superior de `140px` + formulario debajo para mantener el CTA visible sin scroll excesivo).
- **App Shell (Img 2 y 3):**
  - Barra superior fija (`height: 68px`, `position: sticky; top: 0; z-index: 30`) con marca a la izquierda, selector rápido de fecha al centro y accesos de rol + avatar de usuario a la derecha.
  - Barra secundaria de pestañas subrayadas (`height: 48px`, estilo Img 3) anclada bajo el navbar en Portal Vecino y Panel Taquillero.
- **Rejilla de turnos (Img 2):** `1 columna` en `< 640px`, `2 columnas` en `640px–1023px` (ideal para comparar `MANANA` y `TARDE` lado a lado en la fecha elegida), y hasta `3 columnas` (`grid-template-columns: repeat(3, minmax(0, 1fr))`) cuando se muestra la vista multi-día (próximos días), con `gap: 20px`.
- **Vista detalle de turno (Img 3):** cabecera en dos bloques (izquierda breadcrumb + título + horario/estado; derecha KPI de plazas libres grande y legible), seguida de galería fotográfica principal (`aspect-ratio: 16/9`, `max-height: 380px`) + tira de miniaturas (`3–4` fotos) y debajo un layout asimétrico `1.2fr / 0.8fr` (información del turno y reglas a la izquierda; tarjeta fija de reserva/venta a la derecha).
- **Breakpoints Tailwind v4:** `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`. Ningún desbordamiento horizontal a `320px` ni `390px`.

## Elevation & Depth

Elevación híbrida sobria: las superficies elevadas (tarjetas, navbar, modales) utilizan sombras multicapa transparentes calibradas para Light Mode (`better-ui`), mientras que los divisores, inputs y estados seleccionados mantienen bordes estructurales explícitos.

### Shadow Vocabulary
- **Card Rest (`--shadow-card`):** `0px 0px 0px 1px oklch(0 0 0 / 0.06), 0px 1px 2px -1px oklch(0 0 0 / 0.06), 0px 2px 4px 0px oklch(0 0 0 / 0.04)` — estado en reposo de tarjetas de turno, bonos y reservas.
- **Card Hover (`--shadow-card-hover`):** `0px 0px 0px 1px oklch(0 0 0 / 0.08), 0px 4px 10px -2px oklch(0 0 0 / 0.08), 0px 2px 6px 0px oklch(0 0 0 / 0.05)` — respuesta sutil al puntero en tarjetas interactivas.
- **Floating Shell (`--shadow-modal`):** `0px 0px 0px 1px oklch(0 0 0 / 0.07), 0px 20px 44px -12px oklch(0.2 0.03 215 / 0.18)` — tarjeta split de Auth, diálogos modales y pase QR ampliado.
- **Navbar Sticky (`--shadow-nav`):** `0px 1px 0px 0px #D5E2E8, 0px 4px 12px -4px oklch(0 0 0 / 0.04)` — separación limpia al hacer scroll.

### Named Rules
**The Ghost Border Fallback Rule (`better-ui`).** Toda superficie que sustituya su borde por una sombra ring (`0 0 0 1px ...`) declara además `border: 1px solid transparent` para que el modo `forced-colors` siga dibujando un contorno visible.
**The Structural Input Border Rule.** Los campos de formulario, selectores y divisores nunca confían solo en sombra: usan siempre borde sólido `1px solid var(--border-strong)` (`>= 3:1` de contraste no textual).

## Shapes

Geometría redondeada y amable inspirada en las 3 imágenes de referencia, gobernada estrictamente por **radios concéntricos** (`better-ui`).

- **Fórmula obligatoria:** `outerRadius = innerRadius + padding + borderWidth` siempre que el padding sea uniforme y `<= 24px`.
  - Auth split-card: contenedor exterior `28px` (`rounded-[28px]`), padding `12px` (`p-3`), panel fotográfico interior `16px` (`rounded-[16px]`).
  - Tarjeta de turno (`TurnoCard`): exterior `20px` (`rounded-[20px]`), padding `8px` (`p-2`), imagen interior `12px` (`rounded-[12px]`).
  - Diálogo modal / Pase QR: exterior `24px`, padding interno `24px` (superficies separadas -> bloque QR interno `12px`).
  - Botones primarios, secundarios, chips de filtro, badges y campos de Auth (Img 1): forma píldora (`9999px` / `rounded-full`).
  - Campos de formularios densos en Taquilla / configuración de turnos: `12px` (`rounded-[12px]`) para distinguir claramente formularios operativos de acciones píldora.
- **Contorno fotográfico (`better-ui`):** toda fotografía (`<img>` de piscina en Auth, cards y galería) lleva `outline: 1px solid oklch(0 0 0 / 0.1); outline-offset: -1px;` (nunca `outline-slate-*` ni color de marca).

## Components

Librería estandarizada estilo shadcn/ui en Angular 19 (`frontend/src/app/shared/ui/*`), implementada con componentes standalone, `input()`/`output()` signals, Tailwind CSS v4 (`@theme inline` + tokens semánticos en `styles.css`), `cva` opcional o mapas de variantes tipados sin dependencias innecesarias, y `lucide-angular` como única librería de iconos.

### Estándar de iconos (`better-ui` + `lucide-angular`)
- Librería única: `lucide-angular` en todas las vistas.
- Grosor de trazo acoplado al peso del texto adyacente con `absoluteStrokeWidth`: `1.5px` junto a texto `400` (`14–16px`), `2px` junto a `500–600`, `2.5px` junto a `700` o iconos independientes enfatizados.
- Color siempre por `currentColor` (sin hex fijos en SVG); variante `outline` por defecto y énfasis relleno/primario en estado activo.

### 1. Primitivos UI (`src/app/shared/ui/`)

| Componente | Selector | Variantes / API | Reglas exactas de diseño y accesibilidad |
|---|---|---|---|
| **Button** | `button[uiButton]`, `a[uiButton]` | `variant`: `primary \| secondary \| ghost \| destructive \| outline`; `size`: `sm (36px) \| md (44px) \| lg (48px) \| icon (44x44px)`; `loading: boolean` | Forma `rounded-full`; altura mínima `44px` en móvil (`md`/`lg`); alineación óptica `-2px` de padding en el lado del icono (`ps-4 pe-3.5` o inverso); hover solo bajo `@media (hover: hover)`; `-webkit-tap-highlight-color: transparent`; `active:scale-[0.98]`; `focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2`; spinner accesible + `aria-busy` en `loading`. |
| **Input / Field** | `input[uiInput]`, `ui-field` | `shape`: `default (12px) \| pill (9999px)`; soporte leading/trailing icon, label visible, hint y error inline | Altura mínima `44px`; borde `1px solid var(--border-strong)`; `aria-invalid` y `aria-describedby` enlazados al mensaje de error; nunca placeholder en sustitución de `<label>`. |
| **Badge** | `ui-badge` | `tone`: `open \| warning \| closed \| neutral \| info`; `overlay?: boolean` | Forma píldora (`9999px`), `13px` semibold; versión `overlay` (Img 2) usa fondo `bg-white/95 backdrop-blur-sm` con punto semántico de `8px` y sombra suave sobre fotografía. |
| **Card** | `ui-card` | `interactive?: boolean`; `padding`: `none \| sm (8px) \| md (16px) \| lg (24px)` | Fondo `surface`, `border: 1px solid transparent`, `box-shadow: var(--shadow-card)`; en `interactive` transiciona `box-shadow` y `translateY(-2px)` solo en `@media (hover: hover)` (`150ms ease-out`). Radios concéntricos con contenido hijo. |
| **Tabs** | `ui-tabs` | `items: TabItem[]`, `activeId` signal, navegación por URL o estado | Estilo Img 3: lista horizontal con borde inferior `1px solid var(--border)`, pestaña activa con subrayado sólido `2px` en `primary`, texto `ink` `600`, inactiva `ink-muted`; soporte teclado (`ArrowLeft`/`ArrowRight`, `role="tablist"`). |
| **Dialog / Sheet** | `ui-dialog` | `open` signal, `title`, `description`, cierre por `Esc` y backdrop | Usa `<dialog>` nativo o `@angular/cdk/dialog` con focus trap, retorno de foco al disparador, `overscroll-behavior: contain` en cuerpo desplazable y animación `150ms` (`opacity` + `scale(0.98 -> 1)`), respetando `prefers-reduced-motion`. |
| **Alert** | `ui-alert` | `tone`: `error \| warning \| success \| info`; `role="alert"` o `status` | Fondo suave semántico, icono líder `2px`, texto claro sin jerga técnica; usado para errores `401`/`403`/`409` y confirmación de cancelación o validación QR. |
| **Progress (AforoBar)** | `ui-aforo-bar` | `ocupadas`, `maximo`, `estado` | Barra de `8px` (`rounded-full`) con tramo coloreado según disponibilidad (`success` > 20%, `warning` <= 20%, `destructive` 0% o `CERRADO`), etiqueta accesible `aria-valuenow/max` y cifras `tabular-nums`. |
| **Segmented / Stepper** | `ui-plazas-stepper` | `value` (`1..4`), `max` (acotado al mínimo entre `4` y `plazasLibres`) | Botones `-` / `+` de `44x44px` con contador central en `tabular-nums`, sin permitir enviar valores fuera de rango. |
| **Skeleton** | `ui-skeleton` | `variant`: `card \| row \| kpi \| qr` | Pulso suave en `surface-subtle` respetando dimensiones exactas para evitar *layout shift* (CLS = 0). |

### 2. Componentes de dominio (`src/app/shared/patterns/`)

- **`AppNavbarComponent` (Img 2 y 3):** barra fija con logo `ChapuzónBarrio`, control rápido de fecha (hoy/calendario), accesos rápidos con icono circular (`Reservas`, `Bonos` en Vecino; `Validar QR` en Taquillero) y chip de usuario con menú `Cerrar sesión`.
- **`QuickFilterStripComponent` (Img 2):** fila horizontal scrollable de filtros circulares/pill (`Hoy`, `Mañana`, próximos días de la semana, `Solo Mañana`, `Solo Tarde`, `Con plazas`), sustituyendo los iconos de deportes de Img 2 por la agenda real de la piscina.
- **`TurnoCardComponent` (Img 2):** tarjeta fotográfica (`rounded-[20px] p-2`) con imagen de piscina `16:10` (`rounded-[12px]`, `outline-black/10`), pill superior izquierda de estado (`Abierto` / `Últimas plazas` / `Completo` / `Cerrado`), título de franja y fecha, filas con icono (`Clock` horario, `Users` plazas ocupadas/aforo), `ui-aforo-bar` y pie con indicador de plazas libres + botón `Reservar` o `Ver detalle`. En hover de escritorio la foto escala `1.025` dentro de `overflow-hidden`.
- **`TurnoDetailHeaderComponent` (Img 3):** breadcrumb (`Turnos / 15 jul · Mañana`), título grande, metadatos `Abierto · 10:00–14:30` a la izquierda y bloque KPI destacado a la derecha (`42 plazas libres` sobre `100` en `tabular-nums`), seguido de foto principal + tira de miniaturas.
- **`QrPassCardComponent` (Vecino):** tarjeta/modal de pase de entrada con QR SVG generado en cliente (`qrcode`), datos de turno (fecha, franja, horario, plazas, modalidad `Bono` / `Pago en taquilla`), estado (`ACTIVA`/`VALIDADA`/`CANCELADA`), botón `Copiar código` y botón `Cancelar reserva` con aviso contextual de la ventana de 2 horas.
- **`QrValidatorPanelComponent` (Taquillero):** superficie de alta legibilidad para puerta con campo de entrada inmediata (autofocus, pegar o lector USB) + botón `Escanear con cámara` (`BarcodeDetector` con fallback claro si no está soportado), y tarjeta de resultado a pantalla ancha en verde (`Acceso permitido · N plazas`) o rojo (`Acceso denegado · motivo`).

### Motion & Interaction Grammar
- Transiciones rápidas y precisas: `150ms ease-out` para estados de color, borde y sombra; `200ms cubic-bezier(0.22, 1, 0.36, 1)` para apertura de diálogos y cambio de pestaña.
- Sin animaciones de entrada encadenadas en scroll, sin parallax y sin tarjetas que reboten.
- Bajo `@media (prefers-reduced-motion: reduce)` toda animación y zoom fotográfico se reduce a transición instantánea.

## Do's and Don'ts

### Do:
- **Do** mantener los radios concéntricos (`outerRadius = innerRadius + padding`) en Auth (`28px / 12px / 16px`) y `TurnoCard` (`20px / 8px / 12px`).
- **Do** aplicar `outline: 1px solid oklch(0 0 0 / 0.1); outline-offset: -1px;` sobre toda fotografía real de piscina y `border: 1px solid transparent` en toda tarjeta con sombra ring.
- **Do** usar `tabular-nums` en plazas libres, aforo máximo, horarios y usos de bonos.
- **Do** emparejar el `strokeWidth` de `lucide-angular` al peso del texto adyacente (`1.5px` / `2px` / `2.5px`) con `currentColor`.
- **Do** mostrar siempre estados explícitos de carga (`ui-skeleton`), vacío (con acción siguiente) y error de backend (`401`, `403`, `404`, `409`) sin ocultar el motivo ni inventar reglas en cliente.
- **Do** mantener áreas táctiles `>= 44x44px` y contener el scroll (`overscroll-behavior: contain`) en todos los diálogos.

### Don't:
- **Don't** usar colores violeta o lavanda en fondos, degradados, sombras ni badges.
- **Don't** incluir botones OAuth/Google, checkboxes de términos ficticios, estrellas de valoración, reseñas ni servicios fuera de alcance (cursos, hamacas, bar, pasarela de pago real).
- **Don't** usar mayúsculas sostenidas (`text-transform: uppercase`) en etiquetas de formulario, botones o titulares principales.
- **Don't** mezclar varias librerías de iconos ni incrustar `fill="#..."` fijos en iconos SVG.
- **Don't** aplicar estilos `:hover` sin `@media (hover: hover)` (en Tailwind v4 usar el modificador estándar `hover:`).
- **Don't** duplicar reglas de validación de dominio en el frontend que ya impone el backend (el backend es la única autoridad ante conflictos `409`, caducidad de bonos o ventana de 2 horas).
