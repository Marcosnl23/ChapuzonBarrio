---
name: ChapuzónBarrio
description: Sistema de diseño "Pizarra Serena · Señalética Municipal" en Angular 19 para la reserva de jornadas, gestión de bonos y pases QR de la piscina municipal del barrio.
colors:
  ground: "#FFFFFF"
  surface: "#F4F6F8"
  neutral-soft: "#EDF1F5"
  border: "#D5DCE4"
  border-input: "#7D8B99"
  ink: "#13202C"
  ink-muted: "#526273"
  cobalt: "#1E3448"
  cobalt-dark: "#142433"
  buoy: "#DEC27D"
  open: "#1E6B52"
  open-soft: "#EBF5F0"
  warning: "#9A6310"
  warning-soft: "#FBF4E4"
  closed: "#9F2D3A"
  closed-soft: "#FBEFF0"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.18
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Public Sans, system-ui, -apple-system, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "Public Sans, system-ui, -apple-system, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.01em"
rounded:
  xs: "2px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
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
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.ground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.cobalt-dark}"
    textColor: "{colors.ground}"
  button-secondary:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    borderColor: "{colors.border-input}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-inverted:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.cobalt}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 20px"
    height: "44px"
  button-destructive:
    backgroundColor: "{colors.closed}"
    textColor: "{colors.ground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-destructive-outline:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.closed}"
    borderColor: "{colors.closed}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  input-field:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    borderColor: "{colors.border-input}"
    borderWidth: "1.5px"
    focusBorderColor: "{colors.cobalt}"
    focusRing: "0 0 0 3px #1E344824"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  card:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    borderColor: "{colors.border}"
    rounded: "{rounded.lg}"
    padding: "20px"
  badge-open:
    backgroundColor: "{colors.open-soft}"
    textColor: "{colors.open}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 9px"
  badge-warning:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.warning}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 9px"
  badge-closed:
    backgroundColor: "{colors.closed-soft}"
    textColor: "{colors.closed}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 9px"
  badge-neutral:
    backgroundColor: "{colors.neutral-soft}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 9px"
  badge-buoy:
    backgroundColor: "#DEC27D29"
    borderColor: "#DEC27D73"
    textColor: "{colors.buoy}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 9px"
  tabs:
    activeColor: "{colors.cobalt}"
    inactiveColor: "{colors.ink-muted}"
    indicatorHeight: "2px"
    indicatorColor: "{colors.cobalt}"
  stepper-button:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    borderColor: "{colors.border-input}"
    rounded: "{rounded.md}"
    size: "44px"
  dialog:
    backgroundColor: "{colors.ground}"
    borderColor: "{colors.border}"
    rounded: "{rounded.lg}"
    padding: "24px"
---

# Design System: ChapuzónBarrio

## Overview

**Creative North Star: "Pizarra Serena · Señalética Municipal"**

ChapuzónBarrio adopta una dirección inspirada en la señalética municipal arquitectónica: clara, ordenada, de lectura inmediata bajo luz solar directa y libre de adornos. El sistema funciona exclusivamente en **Light Mode**, combinando un lienzo gris pizarra muy claro (`#F4F6F8`), superficies blancas nítidas (`#FFFFFF`) delimitadas por bordes finos (`#D5DCE4`), paneles protagonistas en azul cobalto oscuro (`#1E3448`) y acentos boya (`#DEC27D`) reservados únicamente sobre cobalto.

La fotografía real se limita al panel de marca de Auth y al hero de la jornada de hoy en Jornadas Públicas. Las tarjetas de rejilla semanal, reservas, bonos y taquilla prescinden de fotografías decorativas para priorizar el calendario, las plazas libres, los precios por plaza y la acción principal.

**Key Characteristics:**
- Jerarquía tipográfica dual con carácter: `Bricolage Grotesque` para marca, titulares, cifras KPI y días; `Public Sans` para interfaz, formularios y lectura continua; `JetBrains Mono` solo para `tokenQr` e identificadores `#RES-` / `#Bono`.
- Geometría arquitectónica con radios contenidos (`4px` badges/barras, `6px` botones/inputs/cajas de fecha, `8px` tarjetas/heroes/diálogos). Solo los puntos de estado usan `9999px`.
- Elevación resuelta mediante bordes estructurales (`#D5DCE4` en tarjetas y `#7D8B99` en controles) en lugar de sombras difusas.
- Cero duplicación de reglas de negocio: el frontend refleja las tarifas y estados devueltos por el backend (`ABIERTO`, `CERRADO`, `ACTIVO`, `AGOTADO`, `CADUCADO`, `ACTIVA`, `VALIDADA`, `CANCELADA`).

## Colors

### Brand & Structural
- **Cobalto (`cobalt` `#1E3448`):** acción principal (`Entrar`, `Reservar`, `Confirmar reserva`, `Validar acceso`, `Emitir bono`), isotipo de marca, paneles protagonistas (Auth izquierda, Hero de hoy, Tu pase de hoy, Resumen operativo de hoy, Detalle cabecera, Saldo de bonos), tab activa y anillo de foco.
- **Cobalto Oscuro (`cobalt-dark` `#142433`):** `:hover` del primario, franja inferior de tarifas dentro del hero de hoy y fondo del marco fotográfico.
- **Boya (`buoy` `#DEC27D`):** acento cálido de uso **exclusivo sobre superficies cobalto**: precios destacados en el hero, badge «Hoy abierta», «Tu pase de hoy», «Abierta · 10:00–20:30», barra de progreso en oscuro, cifra «Por llegar», saldo total de bonos, texto de los badges «Taquilla» y «Recomendado», y filete inferior de `4px` en la cabecera móvil de Auth.

### Neutrals
- **Blanco (`ground` `#FFFFFF`):** tarjetas, navbar superior, banda de cabecera con pestañas, inputs, footer y pase QR.
- **Pizarra Clara (`surface` `#F4F6F8`):** lienzo global de vistas interiores y cajas secundarias dentro de tarjetas.
- **Neutro Suave (`neutral-soft` `#EDF1F5`):** badges cerrados/agotados, chips inactivos y casillas de fecha cerradas.
- **Borde (`border` `#D5DCE4`):** contorno estructural de tarjetas, navbar, banda de pestañas y separadores internos.
- **Borde Input (`border-input` `#7D8B99`):** contornos de inputs, botones secundarios y stepper (`>= 3:1` contraste no textual).
- **Tinta (`ink` `#13202C`):** titulares, importes, plazas libres y texto principal.
- **Tinta Atenuada (`ink-muted` `#526273`):** metadatos, subtítulos, ayudas, horarios y pies de página.

### Semantic
- **Verde Aforo (`open` `#1E6B52` / `open-soft` `#EBF5F0`):** `Abierto`, `Activo`, `Activa`, `Tranquilo`, `Acceso permitido` (`200 OK`) y barra de progreso saludable.
- **Ámbar Aforo (`warning` `#9A6310` / `warning-soft` `#FBF4E4`):** `Últimas plazas` (`<= 20%` libre), `Aforo crítico` (`>= 85%` ocupado), `Medio` y alertas de ventana de 2 horas.
- **Carmesí Bloqueo (`closed` `#9F2D3A` / `closed-soft` `#FBEFF0`):** `Completo`, `Caducado`, `Cancelada`, `Lleno`, `Acceso denegado` (`400`/`404`/`409`) y acciones destructivas (`Cancelar reserva`).

### Mapping CSS en Angular (`frontend/src/styles.css`)
Para mantener compatibilidad con las utilidades existentes sin invertir fondos, los tokens de `:root` mapean `--background: #F4F6F8` (lienzo), `--surface: #FFFFFF` (superficie de tarjetas/navbar/inputs), `--surface-subtle: #F4F6F8` (cajas internas), `--primary: var(--cobalt)`, `--primary-hover: var(--cobalt-dark)`, `--primary-soft: var(--neutral-soft)`, `--success: var(--open)`, `--destructive: var(--closed)` y `--border-strong: var(--border-input)`.

### Named Rules
**The Buoy-on-Cobalt Rule.** El acento `buoy` (`#DEC27D`) solo aparece sobre fondos `cobalt` o `cobalt-dark`; nunca sobre blanco ni gris claro, donde perdería contraste.
**The No-Violet Rule.** Queda prohibido cualquier matiz violeta, índigo o lavanda en fondos, degradados, sombras o chips.

## Typography

- **Display (`font-display`):** `Bricolage Grotesque` (pesos `700` y `800`). Marca, titulares de página/hero, nombres de día, cifras KPI, precios y saldo de bonos.
- **UI & Body (`font-sans` / `font-ui`):** `Public Sans` (pesos `400`, `500`, `600`, `700`). Navegación, formularios, etiquetas, botones, tablas y cuerpo de texto.
- **Mono (`font-mono`):** `JetBrains Mono` (pesos `500` y `600`). Exclusivamente para `tokenQr` y referencias (`#RES-104`, `Bono #12`).

### Hierarchy
- **Display Hero Auth:** `800`, `clamp(2rem, 3.8vw, 3.125rem)`, line-height `1.04`, tracking `-0.035em`.
- **Display Hero Hoy:** `800`, `2.125rem` (`34px`), line-height `1.1`, tracking `-0.03em`.
- **Headline:** `800`, `1.5rem–1.75rem` (`24–28px`), line-height `1.18`, tracking `-0.025em`.
- **Title (Card/Dialog):** `700`, `1.0625rem–1.25rem` (`17–20px`), line-height `1.25`, tracking `-0.015em`.
- **Body:** `400`, `0.9375rem` (`15px`), line-height `1.5`, medida máxima `65ch`.
- **Label:** `600`, `0.8125rem` (`13px`), line-height `1.25`.
- **Mono:** `500`, `0.75rem` (`12px`), line-height `1.35`.

### Named Rules
**The Tabular Figures Rule.** Todo contador de aforo, porcentaje, horario, precio, saldo de bono y fecha de tarjeta usa `font-variant-numeric: tabular-nums`.
**The Sentence-Case Rule.** Etiquetas, botones, pestañas y titulares en *sentence case*. Solo la abreviatura del mes en el bloque de calendario (`JUL`) va en mayúsculas.

## Layout

- **Contenedor principal:** `max-width: 1200px`, centrado con padding lateral adaptable (`16px` móvil `< 640px`, `24px` tablet, `32px` escritorio `>= 1024px`).
- **Auth split pantalla completa:** en `>= 1024px`, dos paneles de altura `min-h-screen` (izquierda `52%` / máx. `752px` en `#1E3448` con marca, titular, foto real y 3 métricas al pie; derecha `#FFFFFF` con barra superior «Consultar jornadas sin entrar» + segmentado `[Entrar | Crear cuenta]`, formulario centrado `max-w-[440px]` y pie). En móvil `< 1024px`, cabecera compacta `#1E3448` con filete `#DEC27D` de `4px` y formulario debajo.
- **App Shell (interiores):**
  - Barra superior fija (`height: 68px`, fondo `#FFFFFF`, `border-b border-[#D5DCE4]`).
  - Banda de cabecera blanca full-bleed bajo la navbar en Portal Vecino y Panel Taquillero con saludo/título y pestañas subrayadas (`2px solid #1E3448`).
  - Lienzo `#F4F6F8` con secciones de flujo directo y footer blanco con `border-t border-[#D5DCE4]`.
- **Rejillas por vista:**
  - **Jornadas Públicas:** Hero cobalto de hoy (foto derecha en escritorio, foto superior + filete boya en móvil, franja inferior `#142433` de tarifas) + barra de filtros + rejilla `1 / 2 / 3` columnas de tarjetas de calendario.
  - **Portal Vecino — Días disponibles:** banner cobalto «Tu pase de hoy» (cuando aplica) + barra de filtros + rejilla `1 / 2 / 3` columnas.
  - **Portal Vecino — Detalle y reserva:** enlace «Volver a días disponibles» + cabecera cobalto con KPI de plazas libres y precio + grid asimétrico `1.15fr / 0.85fr` (izquierda: detalles de jornada + bloque de zonas cuando Spec 011 esté disponible + normas; derecha: formulario de plazas y modalidad).
  - **Portal Vecino — Mis entradas:** filtros `Todas / Activas / Historial` + grid `1.25fr / 400px` en escritorio (izquierda: activas con borde izquierdo `3px` cobalto e historial compacto; derecha: panel QR lateral *sticky* siempre visible en escritorio, además del diálogo modal en móvil o al pulsar «Ver código QR»).
  - **Portal Vecino — Mis bonos:** banner cobalto con saldo total en `#DEC27D` + grid `1 / 2 / 3` cols de bonos + grid `2` cols de compra (`Bono 20 baños` destacado con borde `1.5px #1E3448`).
  - **Panel Taquillero:**
    - *Jornadas y aforo:* panel cobalto «Resumen operativo de hoy» (barra boya + 4 KPIs) + barra filtros + grid `2` cols de jornadas con precio y acciones.
    - *Taquilla:* grid `1.1fr / 0.9fr` (jornada + tarjeta persistente «Último pase emitido en taquilla» con mini QR a la izquierda; emisión y total a la derecha).
    - *Validar QR:* tarjeta superior con input mono + `Validar acceso` + `Escanear con cámara`, y veredictos a pantalla ancha en verde (`open`/`open-soft`) o rojo (`closed`/`closed-soft`).
    - *Bonos:* grid `1.2fr / 0.85fr` (consulta + franja saldo cobalto a la izquierda; emisión con selector de 2 modalidades con precios reales a la derecha).

## Elevation & Borders

- **Sin sombras difusas en tarjetas:** toda tarjeta en reposo usa fondo `#FFFFFF` y borde `1px solid #D5DCE4`. En hover (tarjetas interactivas), el borde pasa a `#7D8B99` con desplazamiento vertical sutil `-2px`.
- **Controles e inputs:** borde sólido `1.5px solid #7D8B99` (botones secundarios `1px solid #7D8B99`). Foco de input: borde `2px solid #1E3448` y anillo `0 0 0 3px #1E344824`.
- **Diálogos modales:** `border: 1px solid #D5DCE4` y `--shadow-modal` (`0px 0px 0px 1px oklch(0 0 0 / 0.08), 0px 20px 44px -12px rgba(19, 32, 44, 0.24)`) sobre backdrop `#13202C/50` con desenfoque sutil.

## Shapes & Brand Mark

- **Radios:**
  - `2px` (`xs`): micro-detalles.
  - `4px` (`sm`): badges de estado, contadores en pestañas, pistas de barra de progreso, cajas de iniciales y pill de rango.
  - `6px` (`md`): botones, inputs, selector de fecha, chips de filtro, bloque de fecha en tarjeta, mini QR, botones stepper y alertas.
  - `8px` (`lg`): tarjetas, paneles cobalto (hero, resumen hoy, cabecera detalle), marcos fotográficos de Auth/hero y diálogos modales.
  - `9999px` (`pill`): únicamente indicadores de punto (`6px`) dentro de badges.
- **Isotipo oficial (`ui-brand-mark` / `favicon.svg`):** cuadrado `36×36` (`rx="6"`) con 3 líneas horizontales de piscina (`stroke-width="2.5"`, `stroke-linecap="round"`) y boya circular en `(24, 18)` con `r="3.2"` en `#DEC27D` y contorno `#1E3448`. Variante `dark` (fondo `#1E3448`, líneas blancas) para fondos claros y variante `light` (fondo `#FFFFFF`, líneas `#1E3448`) para fondos cobalto.

## Components

### 1. Primitivos UI (`src/app/shared/ui/`)
- **`ui-brand-mark`:** isotipo geométrico de 3 calles y boya (`variant: 'dark' | 'light'`, `size`).
- **`button[uiButton]` / `a[uiButton]`:** variantes `primary`, `secondary`, `outline`, `ghost`, `destructive`, `destructive-outline`, `inverted`; tamaños `sm` (`36px`), `md` (`44px`), `lg` (`48px`), `icon` (`44×44px`); radio `6px`; spinner accesible en `loading`.
- **`input[uiInput]`:** radio `6px`, borde `1.5px solid #7D8B99`, altura mínima `44px`, anillo de foco `#1E344824`.
- **`ui-badge`:** radio `4px`, tonos `open`, `warning`, `closed`, `neutral`, `info`, `buoy`; punto opcional `6px`.
- **`ui-card`:** radio `8px`, fondo `#FFFFFF`, borde `1px solid #D5DCE4`, paddings `none | sm | md | lg`, hover interactivo por borde y `-2px`.
- **`ui-tabs`:** pestañas horizontales subrayadas `2px solid #1E3448`, soporte `ArrowLeft`/`ArrowRight`, contador `4px` en cobalto cuando la pestaña está activa.
- **`ui-aforo-bar`:** barra `7px`, radio `4px`, colores `open`/`warning`/`closed` con `role="progressbar"`.
- **`ui-plazas-stepper`:** botones `-` / `+` cuadrados `44×44px` radio `6px` con borde `#7D8B99` y contador central `Bricolage Grotesque` `20px` `800`.
- **`ui-alert`:** radio `6px`, tonos `error`, `warning`, `success`, `info` (borde izquierdo `3px` cobalto en `info`).
- **`ui-dialog`:** radio `8px`, borde `#D5DCE4`, `--shadow-modal`, focus trap, cierre con `Esc` y backdrop.
- **`ui-field`** y **`ui-skeleton`:** alineados con radios `6px`/`8px`.

### 2. Patrones de dominio (`src/app/shared/patterns/`)
- **`AppNavbarComponent`:** barra `68px` con `ui-brand-mark`, enlace `Jornadas` + `Entrar` + `Crear cuenta` en público; chip de iniciales + `Cerrar sesión` en Vecino; badge `Taquilla` (`cobalt`/`buoy`) + nombre + `Cerrar sesión` en Taquillero.
- **`QuickFilterStripComponent`:** contenedor blanco `6px` con `Esta semana`, `Próx. semana`, input fecha, rango en `surface-subtle` y botón toggle `Con plazas` con casilla visual checkbox.
- **`JornadaCardComponent`:** tarjeta calendario sin fotografía, bloque `día/MES`, horario, badge de estado, plazas libres + `ocupadas / aforo`, barra `ui-aforo-bar`, precio por plaza (`tabular-nums`) y CTA.
- **`JornadaDetailHeaderComponent`:** panel cobalto con estado (`buoy` cuando abierta), horario, fecha larga, KPI `libres / aforo` y precio por plaza en boya.
- **`QrPassCardComponent`:** tarjeta con borde `1.5px` cobalto, QR en tinta `#13202C`, ficha de metadatos, botón `Guardar entrada (imagen)` y barra `tokenQr` siempre visible con botón `Copiar código`.
- **`QrValidatorPanelComponent`:** entrada mono con foco rápido, botón `Validar acceso` + `Escanear con cámara`, y veredicto en verde o rojo con códigos de respuesta y datos de reserva.

### 3. Bloque preparado para Spec 011 (Ocupación por zonas)
En el diseño de Paper del detalle de jornada (`Portal Vecino — Detalle y reserva`) figura la tarjeta blanca **«Ocupación orientativa por zonas»** con 5 filas (`Vaso olímpico`, `Carriles de nado`, `Vaso infantil`, `Césped sombra`, `Césped sol`), badges semánticos (`Tranquilo` `open-soft`/`open`, `Medio` `warning-soft`/`warning`, `Lleno` `closed-soft`/`closed`, `Cerrado` `neutral-soft`/`ink-muted`), marca de última actualización y nota legal «Estado orientativo publicado por taquilla. No restringe el acceso con tu pase». En ramas basadas únicamente en `main` sin `GET /api/jornadas/{id}/zonas`, este bloque permanece oculto sin emitir peticiones ni mostrar datos simulados; en su lugar se renderiza la tarjeta «Detalles de la jornada» con los datos reales de `JornadaResponse`.

## Motion & Interaction Grammar
- Transiciones contenidas: `150ms ease-out` para bordes, colores, fondos y desplazamiento `-2px` en tarjetas interactivas.
- `prefers-reduced-motion: reduce` desactiva animaciones y transiciones prolongadas.
- Sin animaciones de entrada encadenadas en scroll, parallax ni sombras que parpadeen.

## Do's and Don'ts

### Do:
- **Do** mantener los radios arquitectónicos (`4px` badges/barras, `6px` controles, `8px` tarjetas/paneles/diálogos).
- **Do** reservar `buoy` (`#DEC27D`) estrictamente sobre superficies `cobalt`/`cobalt-dark`.
- **Do** usar `tabular-nums` en plazas libres, ocupadas, porcentajes, horarios, precios y fechas.
- **Do** mostrar siempre precios reales obtenidos de `GET /api/precios` o `JornadaResponse.precioEntradaCentimos`, con fallback limpio si la carga falla.
- **Do** mantener el código `tokenQr` visible y copiable en un clic dentro de `QrPassCardComponent`.
- **Do** conservar áreas táctiles `>= 44×44px` en acciones principales y navegación móvil.

### Don't:
- **Don't** usar colores violeta, índigo o lavanda.
- **Don't** usar botones/inputs en forma píldora (`rounded-full`) ni sombras difusas en tarjetas en reposo.
- **Don't** añadir fotografías decorativas dentro de las tarjetas semanales de `JornadaCardComponent`.
- **Don't** inventar datos de sub-zonas ni consultar endpoints que no existan en la rama actual.
- **Don't** incluir login OAuth/Google, checkboxes de términos ficticios, estrellas, reseñas ni servicios fuera de alcance.
- **Don't** duplicar reglas de negocio de backend (aforo, caducidad de bonos, ventana de 2 horas) en el frontend.
