# ChapuzónBarrio

Sistema de reserva de entradas y gestión de bonos para la piscina municipal del barrio. Evita las colas en taquilla, los desplazamientos en vano cuando se completa el aforo y la pérdida de cartulinas físicas de abono, garantizando el control estricto de plazas por jornada diaria y el acceso rápido mediante código QR.

**Demo:** [Sin URL](https://chapuzonbarrio.vercel.app) *(Usuario demo vecino: `vecino@demo.es` / `Demo1234!` · Taquillero: `taquillero@demo.es` / `Demo1234!`)* · **Stack:** Java 21, Spring Boot 3.4, PostgreSQL (Supabase), Angular 19 · ![CI](https://github.com/Marcosnl23/ChapuzonBarrio/actions/workflows/ci.yml/badge.svg)

## Capturas

| Vista | Escritorio | Móvil |
| --- | --- | --- |
| **Jornadas públicas** | <img src="docs/screenshots/jornadas-desktop.png" alt="Jornadas públicas en escritorio" width="600" /> | <img src="docs/screenshots/jornadas-mobile.png" alt="Jornadas públicas en móvil" width="200" /> |
| **Panel de vecino** | <img src="docs/screenshots/vecino-desktop.png" alt="Panel de vecino en escritorio" width="600" /> | <img src="docs/screenshots/vecino-mobile.png" alt="Panel de vecino en móvil" width="200" /> |
| **Panel de taquillero** | <img src="docs/screenshots/taquillero-desktop.png" alt="Panel de taquillero en escritorio" width="600" /> | <img src="docs/screenshots/taquillero-mobile.png" alt="Panel de taquillero en móvil" width="200" /> |

## Cómo levantarlo

Requisitos: Java 21, Node 22 y cuenta o instancia local de PostgreSQL / Supabase.

    cp .env.example .env          # Configurar URL de Supabase y JWT_SECRETO
    cd backend && ./mvnw spring-boot:run   # API en http://localhost:8080
    cd frontend && npm ci && npm start     # App en http://localhost:4200

## Decisiones principales

| Decisión | Alternativa descartada | ADR |
| --- | --- | --- |
| Bloqueo optimista (`@Version`) en jornadas de aforo para evitar *overbooking* concurrente | Bloqueos pesimistas en toda la tabla o validación solo en memoria | [0001](docs/adr/0001-control-concurrencia-aforo.md) |
| Entradas emitidas como tokens QR firmados (HMAC-SHA256) validables en puerta sin estado | Códigos numéricos secuenciales fáciles de falsificar | [0002](docs/adr/0002-validacion-qr-firmado.md) |
| Autenticación *stateless* con JWT y autorización por rol (`VECINO`, `TAQUILLERO`) | Sesiones en servidor con cookies | [0003](docs/adr/0003-autenticacion-jwt-roles.md) |
| Reintento acotado (máx. 3 intentos en `REQUIRES_NEW`) ante colisiones optimistas y capas | Bloqueos pesimistas o falsos `409` cuando sobran plazas | [0004](docs/adr/0004-reintento-acotado-bloqueo-optimista-y-capas.md) |
| Jornada única diaria (`10:00–20:30` por defecto, `UNIQUE (fecha)`) sin turnos partidos | Franjas flexibles múltiples, *check-in/check-out* o zonas | [0005](docs/adr/0005-jornada-unica-diaria-sin-turnos.md) |

## Qué NO hace (y por qué)

- **Pasarela de pago real (tarjeta / Bizum):** está fuera de alcance para centrar el dominio en las reglas de aforo, bonos y concurrencia sin depender de terceros ni entornos PCI. En producción: integración con Stripe Checkout o Redsys mediante *webhooks* idempotentes.
- **Notificaciones por SMS o WhatsApp:** añade costes operativos y dependencias externas innecesarias; el comprobante QR se muestra directamente en pantalla y queda guardado en el historial del vecino. En producción: cola asíncrona con proveedor transaccional (Resend / Twilio) tras confirmar la reserva.
- **App móvil nativa (iOS / Android):** duplicaría el desarrollo frente a una SPA *responsive* en Angular que funciona desde cualquier navegador móvil.

## Verificación

    cd backend && ./mvnw verify               # Unitarios (Mockito) + integración SQL (Testcontainers)
    cd frontend && npx ng test --watch=false  # Tests de servicios y guardias (Vitest)

- Cada regla de negocio de `docs/ficha.md` y cada criterio de aceptación de `/specs` cuenta con su test automatizado (`deberia_<comportamiento_esperado>`), cubriendo límites de aforo, caducidad de bonos y ventana de cancelación de 2 horas.
- **Pruebas de concurrencia y sabotaje:** test de integración simulando peticiones simultáneas sobre la última plaza disponible de una jornada para verificar que solo una triunfa y el resto recibe `409 Conflict`.
- **Desarrollo asistido por IA:** flujo estructurado bajo arquitectura Orquestador/Ejecutor documentado en `AGENTS.md` (reglas de arquitectura, diseño previo y contratos) y `memory.md` (trazabilidad de decisiones y estado por rama).