# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Vecino empadronado (`VECINO`):** vecinos y familias con menores a su cargo que consultan la disponibilidad de la piscina municipal antes de salir de casa, reservan entre 1 y 4 plazas en el turno de mañana o tarde, gestionan bonos de 10 o 20 baños y muestran su código QR en la puerta desde el móvil.
- **Taquillero / socorrista (`TAQUILLERO`):** personal en la puerta de la piscina que configura los turnos diarios y su aforo máximo, vende entradas presenciales sin bono, emite o consulta bonos por correo del vecino y valida los códigos QR al acceso en segundos y bajo luz solar exterior.
- **Visitante sin autenticar:** vecino que consulta el aforo disponible por fecha (`GET /api/turnos`) antes de iniciar sesión o registrarse.

## Product Purpose

Eliminar las colas en taquilla, los desplazamientos en vano por «aforo completo» y la pérdida o deterioro de cartulinas físicas de abono en la piscina municipal del barrio. El éxito consiste en que cualquier vecino consulte plazas reales, reserve en menos de 30 segundos y acceda con su QR en pantalla, mientras el taquillero controla el aforo en tiempo real sin *overbooking* y valida entradas en puerta sin fricción.

## Positioning

Control estricto de aforo en tiempo real por turno (`MANANA` y `TARDE`) respaldado por bloqueo optimista en PostgreSQL y acceso sin colas mediante pases QR firmados con HMAC-SHA256 verificables al instante, sin depender de pasarelas de pago externas ni apps nativas.

## Operating Context

- **Uso exterior y móvil prioritario:** los vecinos abren su pase QR y reservan desde el móvil caminando hacia la piscina o bajo luz solar intensa; el taquillero opera desde tablet, móvil o PC en mostrador con sol o reflejos.
- **Dos turnos diarios fijos por franja:** `MANANA` (`10:00–14:30` por defecto) y `TARDE` (`15:30–20:30` por defecto), con horarios personalizables por el taquillero al crear cada turno.
- **Autenticación y roles:** sesión JWT de 3 horas (`sessionStorage`, sin *refresh tokens*); auto-registro público reservado al rol `VECINO`; sin OAuth social.
- **Entorno demo obligatorio:** cuentas reproducibles `vecino@demo.es` (`VECINO`) y `taquillero@demo.es` (`TAQUILLERO`), contraseña `Demo1234!`.

## Capabilities and Constraints

- **Backend ya cerrado (`specs/001` a `004`):**
  - Auth: `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`.
  - Turnos: `GET /api/turnos?fecha=YYYY-MM-DD` (público), `POST /api/taquillero/turnos`, `PATCH /api/taquillero/turnos/{id}/aforo`, `PATCH /api/taquillero/turnos/{id}/estado`.
  - Bonos: `POST /api/vecino/bonos`, `GET /api/vecino/bonos`, `POST /api/taquillero/bonos`, `GET /api/taquillero/bonos?emailVecino=...`.
  - Reservas y QR: `POST /api/vecino/reservas`, `GET /api/vecino/reservas`, `POST /api/vecino/reservas/{id}/cancelar`, `POST /api/taquillero/ventas`, `POST /api/taquillero/accesos/validar`.
- **Reglas de negocio en backend (no duplicar en frontend):**
  - Rechazo `409 Conflict` si se supera el aforo libre, si el turno está `CERRADO`, si el bono está caducado o sin usos suficientes, o si el vecino ya tiene 1 reserva activa en ese turno.
  - Máximo `1..4` plazas por operación.
  - Bonos de `10` (`DIEZ_BANOS`) o `20` (`VEINTE_BANOS`) baños, validez por defecto `90` días, múltiples bonos activos simultáneos permitidos.
  - Cancelación con `>= 2 horas` de antelación respecto al inicio del turno devuelve usos del bono y libera plazas (`reembolsado = true`); con `< 2 horas` cancela sin reembolso ni liberación (`reembolsado = false`).
  - Validación QR anti-replay (`400` firma inválida, `404` inexistente, `409` ya validada o cancelada).
- **Stack técnico confirmado:** Angular 19.2 (componentes standalone + signals), TypeScript, Tailwind CSS v4, librería estandarizada propia estilo shadcn/ui en `frontend/src/app/shared/ui/*`, iconos `lucide-angular`, generación QR cliente (`qrcode`) y escaneo opcional por cámara (`BarcodeDetector` nativo con fallback manual).
- **Fuera de alcance estricto:** pasarela de pago real (tarjeta/Bizum), OAuth/login con Google, cursos de natación, alquiler de hamacas, gestión de bar/cafetería, reseñas/estrellas de clubes, app móvil nativa, notificaciones SMS/WhatsApp.

## Brand Commitments

- **Nombre:** ChapuzónBarrio.
- **Lema:** «La piscina de tu barrio, sin colas».
- **Voz:** cercana, municipal, clara y directa en español de España; verbos en voz activa («Reservar plazas», «Validar acceso», «Comprar bono»), sin anglicismos innecesarios ni jerga técnica visible al vecino.
- **Modo visual:** únicamente Light Mode, optimizado para lectura en exteriores bajo sol.
- **Referencias estructurales aprobadas:** tarjeta split fotográfica en acceso (Img 1 sin OAuth Google), barra superior fija con filtros rápidos y rejilla de tarjetas fotográficas (Img 2 adaptada a turnos de piscina), y vista detalle con pestañas subrayadas y KPI de aforo a la derecha (Img 3).

## Evidence on Hand

- Especificaciones funcionales cerradas: `docs/ficha.md`, `specs/001-auth-roles.md`, `specs/002-turnos-aforo.md`, `specs/003-bonos.md`, `specs/004-reservas-qr.md`.
- ADRs cerrados (no modificar): `docs/adr/0001-control-concurrencia-aforo.md`, `docs/adr/0002-validacion-qr-firmado.md`, `docs/adr/0003-autenticacion-jwt-roles.md`.
- Ausencias que el diseño no debe fabricar: no existen valoraciones/reseñas de usuarios, no existen múltiples sedes/clubes ni precios dinámicos de pasarela real; los pagos de bonos o taquilla se presentan explícitamente como simulados o «Pago en taquilla».
- Activos fotográficos: se utilizarán fotografías reales de piscina con licencia abierta almacenadas en `frontend/public/images/` con crédito único en el pie de página (sin inventar reseñas ni logos ajenos).

## Product Principles

1. **Verdad de aforo antes del clic:** el estado del turno (`Abierto`, `Últimas plazas`, `Completo`, `Cerrado`) y las plazas libres exactas se muestran siempre de forma inmediata y legible.
2. **Una sola piscina, cero ruido de marketplace:** toda la interfaz refleja la operación real de ChapuzónBarrio (dos turnos diarios, bonos digitales y pase QR) sin adornos de catálogo ficticio.
3. **Resiliencia en puerta:** el taquillero puede validar un QR tanto con cámara como pegando/escribiendo o con lector USB en menos de dos interacciones, con feedback inequívoco de acceso permitido o denegado.
4. **Honestidad de reglas y errores:** los rechazos de negocio (`409 Conflict`, ventana `< 2 h`, bono caducado) se explican en lenguaje claro con acción siguiente, delegando siempre la autoridad de validación en el backend.

## Accessibility & Inclusion

- Estándar objetivo: WCAG 2.1 AA, alto contraste apto para exteriores bajo sol (`>= 4.5:1` en texto normal, `>= 3:1` en bordes de inputs y elementos gráficos).
- Áreas táctiles mínimas de `44x44px` en controles móviles y botones de taquilla.
- Navegación completa por teclado con anillo de foco visible (`:focus-visible`), `aria-live` para errores y resultados de validación QR, y respeto estricto de `prefers-reduced-motion: reduce`.
