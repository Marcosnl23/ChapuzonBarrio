# Memoria de trabajo — ChapuzónBarrio

## Rama actual
- `feat/008-jornada-unica` (creada desde `feat/006-007-mejoras` `6107002`)

## Estado actual
- **Fase:** Documentación cerrada para `specs/008-jornada-unica-diaria.md` y `ADR-0005`; implementación de código (`V5`, backend y frontend) pospuesta para la siguiente sesión por indicación del usuario.
- **Completado:**
  - **Documentación `008` + `ADR-0005` (en `feat/008-jornada-unica`):** creada la rama `feat/008-jornada-unica`, redactados `docs/adr/0005-jornada-unica-diaria-sin-turnos.md` y `specs/008-jornada-unica-diaria.md` tras entrevista `/grill-me`, y actualizados `docs/ficha.md`, `README.md`, `PRODUCT.md`, `AGENTS.md` y `memory.md` (sin modificar `docs/adr/0001`–`0004`, `backend/` ni `frontend/`).
  - PR #8 (`specs/006`, `specs/007`, `ADR-0004`, `AGENTS.md`) fusionado en `main` (`328c374`).
  - **Backend (`006` + `ADR-0004`, worker OpenCode `task_cbf622bc44fc`):** DTOs enriquecidos (`ReservaResponse`, `ValidacionQrResponse`, `CrearReservaVecinoRequest` con `usarBonoAutomatico`), nuevos DTOs de lote y control de puerta (`CrearTurnosLoteRequest`, `TurnosLoteResponse`, `AsistenteReservaItem`, `AsistentesTurnoResponse`), `ReservaRepository` con `JOIN FETCH`, `GlobalExceptionHandler` unificado (eliminados los 4 handlers por controlador), `ReintentoOptimistaExecutor` (`REQUIRES_NEW`, máximo 3 intentos), `GET /api/turnos/{id}`, `POST /api/taquillero/turnos/lote`, `GET /api/taquillero/turnos/{id}/asistentes`, `POST /api/taquillero/reservas/{id}/validar-contingencia`, rechazo `409` en turnos finalizados y selección automática FEFO en `BonoService`.
  - **Frontend (`007`, worker OpenCode `task_0221ca146505` + cierre y restauración de tests):** consumo de `GET /api/turnos/{id}` en detalle, alta por lote y vista de asistentes + validación de contingencia en taquillero, FEFO + `usarBonoAutomatico`, contexto enriquecido y descarga PNG en pase QR, contexto de turno y `emailVecino` en validador QR, caché local *offline* de pases activos en `localStorage` con limpieza en `logout()`, eliminación de botones duplicados de cierre de sesión y restauración íntegra de los tests de componente/servicios.
  - PR #7 (`refactor/estructura-capas-backend`, merge `839e17c`) fusionado en `main`.
  - Actualizado `AGENTS.md` reflejando la organización por capas (`controller`, `filter`, `model`, `repository`, `security`, `service`).
  - Redactado `ADR-0004`, `specs/006-mejoras-dominio-y-operacion-backend.md` y `specs/007-mejoras-ux-resiliencia-frontend.md`.
  - PR #5 (`feat/004-reservas-qr`, merge `ffd28e6`) y PR #6 (`feat/005-frontend-ui`, merge `28d97be`) fusionados en `main`.
  - Reorganizados los 74 `.java` de `backend/src/main/java/es/chapuzonbarrio/` en `controller/`, `filter/`, `model/`, `repository/`, `security/` y `service/` (manteniendo `ChapuzonBarrioApplication.java` en la raíz) y los 16 `.java` de `backend/src/test/java/es/chapuzonbarrio/` en `controller/`, `security/`, `service/` más la raíz (`ChapuzonBarrioSmokeTest`, `DatabaseContainerIT`), actualizando únicamente `package` e `import` sin modificar lógica ni nombres de archivo.
  - Creados los 3 ADRs referenciados en `README.md` (`0001`, `0002`, `0003`) — commit `9bb4df6`.
  - Cerrada y fusionada en `main` la spec `specs/001-auth-roles.md` (PR #2, merge `28aa2a1`): backend JWT/Security/Flyway `V1` (`64b9657`) + frontend `FE-1` (`6af9762`) y `FE-2` (`538d0a8`).
  - Creado y confirmado el *scaffold* base (`backend/`, `frontend/`, `.env.example`, `.github/workflows/ci.yml`, `.github/pull_request_template.md`) — commit `b7af8f6`.
  - Cerrada y fusionada en `main` la spec `specs/002-turnos-aforo.md` (PR #3, merge `fdfb668`, CI `backend` + `frontend` en verde incluyendo Testcontainers/`TurnoIT`).
  - Cerrada y fusionada en `main` la spec `specs/003-bonos.md` (PR #4, merge `0a14111`, CI `backend` + `frontend` en verde incluyendo Testcontainers/`BonoIT`).
  - Creado y verificado proyecto en Supabase vía OpenCode MCP (`chapuzonbarrio`, `project_ref`: `jgirmnfpveiqtvdhymqm`, `eu-west-1`, `ACTIVE_HEALTHY`) con `public.usuarios`, `public.turnos` y `public.bonos` + RLS habilitado sin políticas públicas (nota: al conectar backend contra Supabase habrá que sincronizar `flyway_schema_history`).
  - Cerrada `specs/004-reservas-qr.md` (solo backend + BD).
  - `BE-004` implementado por OpenCode (`task_e37ccadf67d3` y ajuste `task_9d7c4a1f919a`): migración `V4__create_reservas.sql` (constraints, índice único parcial de reserva activa, índices FK y RLS), `app.qr.secret` con fallback `QR_SECRETO -> JWT_SECRETO` en `application.yml` y `.env.example`, paquete `es.chapuzonbarrio.reservas` (`QrTokenService` HMAC-SHA256 con `MessageDigest.isEqual`, `Reserva` `@Version`, `ReservaService`, `ReservaController`, `ReservaExceptionHandler` con `409` técnico saneado) y suites `QrTokenServiceTest`, `ReservaServiceTest`, `ReservaWebSecurityTest` y `ReservaIT` (compilado para CI/Docker).
  - Documentado el diseño completo del frontend sin tocar código: `PRODUCT.md`, `DESIGN.md` y `specs/005-frontend-ui.md` tras entrevista `/grill-me` (7 decisiones cerradas).
  - **Ola 1 (`FE-005A`, OpenCode en paralelo):** `fe-005a-ui-kit` (`task_9d72be66594c` — Tailwind v4, tokens `DESIGN.md`, `lucide-angular`, `qrcode`, 6 fotos reales de piscina en `frontend/public/images/`, librería `src/app/shared/ui/*` + tests) y `fe-005a-api-services` (`task_c80c1ab9420c` — `turnos/`, `bonos/`, `reservas/`, `shared/api-error.util.ts` + 26 tests `HttpTestingController`).
  - **Ola 2 (`FE-005B` / `FE-005C` / `FE-005D`, 3 subagentes Antigravity en paralelo tras agotarse el límite gratuito compartido de OpenCode):**
    - `FE-005B`: Login/Register split-card (Img 1), `AppNavbar`, `QuickFilterStrip`, `TurnoCard` y `/turnos` público (`26/26` tests).
    - `FE-005C`: Portal Vecino (`Turnos`, `Mis reservas`, `Mis bonos`), vista detalle `/vecino/turnos/:id` (Img 3) y `QrPassCard` (`23/23` tests).
    - `FE-005D`: Panel Taquillero (`Turnos y aforo`, `Taquilla`, `Validar QR` con `BarcodeDetector` + fallback, `Bonos`) (`21/21` tests).
  - **Ola 3 (Integración y verificación):** `app.routes.ts` con lazy loading (`loadComponent`) e `inicioRedirectGuard`, `app.component.ts` ocultando navbar/footer en `/login` y `/register`, limpieza de estilos legacy en `styles.css`, `allowedCommonJsDependencies: ["qrcode"]`, suite completa `24/24` (`140/140`), build producción `369.72 kB` inicial (`0` warnings) y 3 pruebas de sabotaje verificadas y revertidas.
- **Siguiente paso:** Confirmación explícita del usuario para hacer commit de documentación en `feat/008-jornada-unica`; mañana arrancar la implementación de Flyway `V5`, backend (`es.chapuzonbarrio.*`) y frontend (`jornadas/`) según `specs/008-jornada-unica-diaria.md`.

## Decisiones tomadas
- **ADR-0001 (`docs/adr/0001-control-concurrencia-aforo.md`):** Bloqueo optimista con `@Version` en JPA sobre `Turno` y respuesta `409 Conflict` ante colisión, reforzado con `CHECK` de aforo en PostgreSQL.
- **ADR-0002 (`docs/adr/0002-validacion-qr-firmado.md`):** Entradas emitidas como tokens QR compactos firmados con HMAC-SHA256; validación criptográfica sin estado y control anti-replay/cancelación en PostgreSQL al registrar el acceso.
- **ADR-0003 (`docs/adr/0003-autenticacion-jwt-roles.md`):** Autenticación *stateless* con JWT (`JWT_SECRETO`, `Authorization: Bearer <token>`) y autorización en Spring Security por rol (`VECINO`, `TAQUILLERO`).
- **Cierre de `specs/001-auth-roles.md`:** Expiración del JWT fijada en 3 horas (`10800` s) sin *refresh tokens*, almacenamiento del JWT en `sessionStorage` en Angular, y endpoint público `POST /api/auth/register` exclusivo para rol fijo `VECINO` asignado en backend.
- **Cierre de `specs/002-turnos-aforo.md` (solo backend + BD):** Horarios por defecto (`10:00–14:30` `MANANA`, `15:30–20:30` `TARDE`) personalizables opcionalmente al crear el turno; estado `ABIERTO`/`CERRADO` gestionable por `TAQUILLERO` (un turno `CERRADO` rechaza nuevas ocupaciones con `409 Conflict`, pero permite liberar plazas); consulta pública `GET /api/turnos?fecha=YYYY-MM-DD`.
- **Orden de construcción acordado:** Completar toda la lógica backend + BD (`002-turnos`, `003-bonos`, `004-reservas-qr`) antes de diseñar e implementar los nuevos módulos en frontend.
- **Cierre de `specs/003-bonos.md` (solo backend + BD):** Bonos de `10` o `20` baños emitibles por `VECINO` (compra simulada) y `TAQUILLERO` (emisión presencial para un vecino); validez por defecto de `90` días desde `fechaCompra` (`BONOS_VALIDEZ_DIAS`); permitidos múltiples bonos activos simultáneos por vecino.
- **Cierre de `specs/004-reservas-qr.md` (solo backend + BD):** Vecino reserva `1..4` plazas con bono activo o sin bono (`PAGADO_TAQUILLA` simulado); `TAQUILLERO` registra ventas presenciales sin bono y valida QR HMAC-SHA256 (`QR_SECRETO` con fallback a `JWT_SECRETO`); cierre de turno a `CERRADO` mantiene válidas las reservas existentes e impide nuevas; cancelación con `>= 2 horas` devuelve bono y libera plaza.
- **Diseño frontend (`PRODUCT.md`, `DESIGN.md`, `specs/005-frontend-ui.md`):** Angular 19 + Tailwind CSS v4 + librería propia estandarizada estilo shadcn/ui (`src/app/shared/ui/*`) + `lucide-angular` + `qrcode`; Light Mode exclusivo optimizado para exteriores con azul piscina profundo (`#0B5D73`) sobre lienzo agua-gris (`#F5F8FA`) sin violeta/lavanda; traducción fiel de las 3 imágenes de referencia al dominio real (sin Google OAuth ni reseñas falsas, con accesos demo en Login); fotografías reales con licencia abierta en `frontend/public/images/`; QR renderizado en cliente para Vecino e input rápido + cámara opcional `BarcodeDetector` con fallback para Taquillero.
- **Reorganización backend por capas (decisión explícita del usuario sobre `refactor/estructura-capas-backend`):** Sustituye los paquetes por *feature* (`auth`, `turnos`, `bonos`, `reservas`) por capas técnicas (`controller`, `filter`, `model`, `repository`, `security`, `service`) conservando todos los nombres de archivo, firmas y lógica.
- **ADR-0004 (`docs/adr/0004-reintento-acotado-bloqueo-optimista-y-capas.md`):** Extiende `ADR-0001` con reintento acotado (máx. 3 intentos en `REQUIRES_NEW`) cuando sobran plazas libres ante colisión `@Version` y unifica los manejadores REST en `GlobalExceptionHandler`.
- **ADR-0005 (`docs/adr/0005-jornada-unica-diaria-sin-turnos.md`):** Sustituye los turnos partidos (`MANANA`/`TARDE`) por **jornada única diaria** (`UNIQUE (fecha)`, `10:00–20:30` por defecto), renombrado integral a `Jornada`, consolidación no destructiva `V5` en Supabase, rejilla semanal de 7 días en UI, lote hasta 31 días, cancelación `>= 2 h` antes de la apertura diaria y QR anti-replay de un solo uso (`ADR-0002`).

## Contratos acordados
- **Feature `auth` (`specs/001-auth-roles.md`):**
  - `POST /api/auth/login` -> `200 OK` (JWT con `exp = iat + 3h` + `{ id, email, nombre, rol }`), `400 Bad Request` (validación), `401 Unauthorized` (credenciales inválidas).
  - `POST /api/auth/register` -> `201 Created` (JWT con `exp = iat + 3h` y rol fijo `VECINO` + `{ id, email, nombre, rol }`), `400 Bad Request` (validación), `409 Conflict` (email ya registrado).
  - `GET /api/auth/me` -> `200 OK` (perfil sin hash), `401 Unauthorized` (sin token o token inválido/expirado).
  - Roles: `VECINO` y `TAQUILLERO` (`403 Forbidden` en acceso cruzado).
  - Almacenamiento en frontend Angular: `sessionStorage`.
  - Usuarios demo: `vecino@demo.es` (`VECINO`) y `taquillero@demo.es` (`TAQUILLERO`) con contraseña `Demo1234!`.
  - Variables de entorno: `DATABASE_URL` y `JWT_SECRETO` (>= 32 bytes).
- **Feature `turnos` (`specs/002-turnos-aforo.md` + `specs/006`):**
  - `GET /api/turnos?fecha=YYYY-MM-DD` (público) -> `200 OK` lista ordenada por franja (`MANANA`, `TARDE`) con `{ id, fecha, franja, horaInicio, horaFin, aforoMaximo, plazasOcupadas, plazasLibres, estado }`; `400 Bad Request` si falta o es inválida `fecha`.
  - `GET /api/turnos/{id}` (público) -> `200 OK` `TurnoResponse` o `404 Not Found`.
  - `POST /api/taquillero/turnos` (`TAQUILLERO`) -> `201 Created`, `400 Bad Request`, `409 Conflict` (duplicado `(fecha, franja)`).
  - `POST /api/taquillero/turnos/lote` (`TAQUILLERO`) -> `{ fechaDesde, fechaHasta, aforoManana, aforoTarde, ... }` -> `200 OK` `TurnosLoteResponse` (`creados`, `totalCreados`, `totalOmitidos`).
  - `PATCH /api/taquillero/turnos/{id}/aforo` (`TAQUILLERO`) -> `200 OK`, `400 Bad Request`, `404 Not Found`, `409 Conflict` (nuevo aforo `< plazasOcupadas` o colisión optimista).
  - `PATCH /api/taquillero/turnos/{id}/estado` (`TAQUILLERO`) -> `200 OK`, `400 Bad Request`, `404 Not Found`.
  - Dominio interno: `TurnoService.ocuparPlazas(turnoId, cantidad)` y `liberarPlazas(turnoId, cantidad)` con `@Version` + `CHECK` SQL (`409 Conflict` si turno `CERRADO`, sin plazas suficientes o colisión optimista).
- **Feature `bonos` (`specs/003-bonos.md` + `specs/006`):**
  - `POST /api/vecino/bonos` (`VECINO`) -> `201 Created` `{ id, usuarioId, tipo, usosTotales, usosRestantes, fechaCompra, fechaCaducidad, estado }`.
  - `GET /api/vecino/bonos` (`VECINO`) -> `200 OK` lista ordenada por `fechaCaducidad ASC, id ASC`.
  - `POST /api/taquillero/bonos` (`TAQUILLERO`) -> `201 Created`, `400 Bad Request`, `404 Not Found` (usuario inexistente), `409 Conflict` (destino no es `VECINO`).
  - `GET /api/taquillero/bonos?emailVecino=...` (`TAQUILLERO`) -> `200 OK`, `400 Bad Request`, `404 Not Found`.
  - Dominio interno: `BonoService.consumirUsos(bonoId, usuarioId, cantidad)` y `devolverUsos(bonoId, cantidad)` con `@Version` + `CHECK` SQL (`403` si otro usuario, `409` si caducado, saldo insuficiente o colisión optimista) y selección FEFO automática cuando aplica.
- **Feature `reservas` (`specs/004-reservas-qr.md` + `specs/006` + `ADR-0004`):**
  - `POST /api/vecino/reservas` (`VECINO`) -> `{ turnoId, plazas, bonoId?, usarBonoAutomatico? }` -> `201 Created` `ReservaResponse` con `tokenQr` y detalle de turno (`fecha`, `franja`, `horaInicio`, `horaFin`, `emailVecino`); rechazo `409` en turnos finalizados y reintento optimista acotado (máx. 3 intentos en `REQUIRES_NEW`).
  - `GET /api/vecino/reservas` (`VECINO`) -> `200 OK` historial con detalle de turno vía `JOIN FETCH` ordenado `creadoEn DESC, id DESC`.
  - `POST /api/vecino/reservas/{id}/cancelar` (`VECINO`) -> `200 OK` `CancelacionReservaResponse` (`reembolsado` según ventana de 2 horas).
  - `POST /api/taquillero/ventas` (`TAQUILLERO`) -> `{ turnoId, plazas }` -> `201 Created` `ReservaResponse`.
  - `POST /api/taquillero/accesos/validar` (`TAQUILLERO`) -> `{ tokenQr }` -> `200 OK` `ValidacionQrResponse` enriquecido (`fecha`, `franja`, `horaInicio`, `horaFin`, `emailVecino`); `400` firma/formato inválido sin consultar BD, `404` inexistente, `409` ya validada o cancelada.
  - `GET /api/taquillero/turnos/{id}/asistentes` (`TAQUILLERO`) -> `200 OK` `AsistentesTurnoResponse`.
  - `POST /api/taquillero/reservas/{id}/validar-contingencia` (`TAQUILLERO`) -> `200 OK` `ValidacionQrResponse`.

- **Feature `jornada única` (`specs/008-jornada-unica-diaria.md`, sustituye `turnos` de `002`/`006` en implementación próxima):**
  - `GET /api/jornadas` (público) -> soporta `?fecha=YYYY-MM-DD` o `?fechaDesde=YYYY-MM-DD&fechaHasta=YYYY-MM-DD` (máx. 31 días, ordenado `fecha ASC`) -> `200 OK` `List<JornadaResponse>` o `400 Bad Request`.
  - `GET /api/jornadas/{id}` (público) -> `200 OK` `JornadaResponse` o `404 Not Found`.
  - `POST /api/taquillero/jornadas` (`TAQUILLERO`) -> `{ fecha, aforoMaximo, horaInicio?, horaFin? }` (defecto `10:00–20:30`) -> `201 Created`, `400 Bad Request`, `409 Conflict` (fecha duplicada).
  - `POST /api/taquillero/jornadas/lote` (`TAQUILLERO`) -> `{ fechaDesde, fechaHasta, aforoMaximo, horaInicio?, horaFin? }` (rango máx. 31 días) -> `200 OK` `JornadasLoteResponse`.
  - `PATCH /api/taquillero/jornadas/{id}/aforo` y `/estado` (`TAQUILLERO`) -> `200 OK`, `400 Bad Request`, `404 Not Found`, `409 Conflict`.
  - Reservas y puerta (`jornadaId`, sin `franja`): `POST /api/vecino/reservas` (`{ jornadaId, plazas, bonoId?, usarBonoAutomatico? }`), `POST /api/vecino/reservas/{id}/cancelar` (`>= 2 h` antes de `horaInicio`), `POST /api/taquillero/ventas` (`{ jornadaId, plazas }`), `GET /api/taquillero/jornadas/{id}/asistentes`, `POST /api/taquillero/reservas/{id}/validar-contingencia` y `POST /api/taquillero/accesos/validar` (`v1:<reservaId>:<jornadaId>:<fechaISO>:<plazas>`).
  - Migración Flyway `V5__migrar_turnos_a_jornadas.sql`: consolidación no destructiva de `turnos` en `jornadas` (`UNIQUE (fecha)`), conservando IDs principales (`MANANA`) para mantener validez de reservas/QR existentes y renombrando `turno_id` a `jornada_id` en `reservas`.

## Tests ejecutados
- **Fase verde backend `001-auth-roles` (`.\mvnw.cmd test-compile test`):**
  - Compilación (`test-compile`): OK (incluye `AuthIT` y `DatabaseContainerIT`).
  - Ejecución (`test`): `Tests run: 21, Failures: 0, Errors: 0, Skipped: 0` (`AuthServiceTest` 6/6, `AuthWebSecurityTest` 11/11, `JwtServiceTest` 3/3, `ChapuzonBarrioSmokeTest` 1/1).
  - Prueba de sabotaje verificada (4 mutaciones temporales revertidas): mínimo de 32 bytes en `JwtService`, asignación fija de `Rol.VECINO` en `register`, verificación `passwordEncoder.matches` en `login`, y restricción `hasRole("TAQUILLERO")` en `SecurityConfig`; todas hicieron fallar los tests correspondientes.
- **Backend integración (`./mvnw verify` / `DatabaseContainerIT`, `AuthIT`, `TurnoIT`, `BonoIT`, `ReservaIT`):** `DatabaseContainerIT`, `AuthIT`, `TurnoIT` y `BonoIT` verificados en CI (PR #3 y PR #4); `ReservaIT` compilado localmente en `target/test-classes`, pendiente de ejecución en CI (o Docker local).
- **Fase verde backend `004-reservas-qr` (`.\mvnw.cmd test-compile test`):**
  - Compilación (`test-compile`): OK (incluye `ReservaIT` en `target/test-classes`).
  - Ejecución (`test`): `Tests run: 133, Failures: 0, Errors: 0, Skipped: 0` (`auth` 20 + `turnos` 35 + `bonos` 37 + `reservas` 40 + `smoke` 1).
  - Sabotajes verificados y revertidos por OpenCode (5): HMAC desactivada, ventana de 2 h invertida, segunda reserva activa permitida, anti-replay desactivado y `plazas > 4` permitidas.
- **Fase verde backend `002-turnos-aforo` (`.\mvnw.cmd test-compile test`):**
  - Compilación (`test-compile`): OK (incluye `TurnoIT` en `target/test-classes`).
  - Ejecución (`test`): `Tests run: 56, Failures: 0, Errors: 0, Skipped: 0` (`auth` 21 + `TurnoServiceTest` 19 + `TurnoWebSecurityTest` 16).
  - Sabotajes verificados y revertidos por OpenCode (4): permitir ocupar en turno `CERRADO`, permitir aforo `< plazasOcupadas`, abrir `/api/taquillero/**` con `permitAll` e invertir validación horaria.
- **Fase verde backend `003-bonos` (`.\mvnw.cmd test-compile test`):**
  - Compilación (`test-compile`): OK (incluye `BonoIT` en `target/test-classes`).
  - Ejecución (`test`): `Tests run: 93, Failures: 0, Errors: 0, Skipped: 0` (`auth` 21 + `turnos` + `smoke` 35 + `BonoServiceTest` 21 + `BonoWebSecurityTest` 16).
  - Sabotajes verificados y revertidos por OpenCode (4): permitir consumir bono caducado, permitir saldo negativo, emitir/listar bono para no `VECINO` y abrir `/api/taquillero/bonos` a `VECINO`.
- **Frontend `005-frontend-ui` (`npx ng test --watch=false` y `npm run build`):** `24/24` suites y `140/140` tests en verde (`AppComponent`, `AuthService`, `authInterceptor`, `auth.guards` + `inicioRedirectGuard`, `LoginComponent`, `RegisterComponent`, `ui-kit`, `TurnosService`, `BonosService`, `ReservasService`, `api-error.util`, `AppNavbar`, `TurnoCard`, `PublicTurnos`, `QrPassCard`, `VecinoHome`, `VecinoTurnoDetail`, `VecinoReservasTab`, `VecinoBonosTab`, `QrValidatorPanel`, `TaquilleroHome`, `TaquilleroTurnosTab`, `TaquilleroVentasTab`, `TaquilleroBonosTab`). Build de producción en verde (`369.72 kB` initial raw / `98.83 kB` transfer, `0` warnings, `0` errors, 6/6 fotos en `dist/chapuzonbarrio-frontend/browser/images/`). Sabotajes verificados y revertidos (5 en total entre olas: navegación con flechas en `uiTabs`, servicios HTTP, `roleGuard` en `/vecino/turnos/:id`, inversión de `reembolsado` en cancelación, y veredicto en `QrValidatorPanel`).
- **Reorganización backend por capas (`.\mvnw.cmd test-compile test` en `refactor/estructura-capas-backend`):** Compilados 74 ficheros en `main` y 16 en `test` (incluidos `*IT` y `DatabaseContainerIT`); Surefire ejecutado: `Tests run: 133, Failures: 0, Errors: 0, Skipped: 0` (`ChapuzonBarrioSmokeTest` 1, `AuthWebSecurityTest` 11, `BonoWebSecurityTest` 16, `JwtServiceTest` 3, `ReservaWebSecurityTest` 14, `TurnoWebSecurityTest` 16, `AuthServiceTest` 6, `BonoServiceTest` 21, `QrTokenServiceTest` 8, `ReservaServiceTest` 18, `TurnoServiceTest` 19). Integración `*IT` pendiente de Docker/CI (`./mvnw verify`).
- **Backend `006` + `ADR-0004` (`cd backend; .\mvnw.cmd test-compile test` en `feat/006-007-mejoras`):** `BUILD SUCCESS`, `Tests run: 171, Failures: 0, Errors: 0, Skipped: 0` tras añadir `@Autowired` en los constructores principales de `ReservaService` y `ReintentoOptimistaExecutor` (detectado al arrancar Spring Boot por coexistir constructores de compatibilidad sin anotar) y 2 tests de instanciación Spring en `ReintentoOptimistaExecutorTest` (`5` tests en esa suite, `ReservaServiceTest` `27`, `TurnoServiceTest` `27`, `TurnoWebSecurityTest` `21`, `ReservaWebSecurityTest` `20`, `BonoServiceTest` `26`, `QrTokenServiceTest` `8`, `AuthServiceTest` `6`, `ChapuzonBarrioSmokeTest` `1`); `*IT` compilados en `target/test-classes` sin ejecutar localmente por falta de Docker Desktop. Sabotajes reportados por worker (`task_cbf622bc44fc`, revertidos): rechazo de turno finalizado, comparación `>=` vs `>` FEFO, límite de 14 días en lote y `MAX_INTENTOS` 3 a 1 en `ReintentoOptimistaExecutor`.
- **Verificación en vivo local (`feat/006-007-mejoras`):** Backend levantado en `http://localhost:8080` (`Started ChapuzonBarrioApplication in 7.728 seconds` contra PostgreSQL/Supabase con 5 migraciones Flyway validadas) y frontend Angular en `http://localhost:4200` con respuestas HTTP `200` en `/`, `/api/turnos` directo y proxy `/api`.
- **Frontend `007` (`cd frontend; npx ng test --watch=false` y `npm run build` en `feat/006-007-mejoras`):** `Test Files 24 passed (24)`, `Tests 159 passed (159)` tras restaurar los tests previos de componente y añadir tests para `TurnosService` (`obtenerPorId`, `crearLote`) y `ReservasService`/caché (`listarAsistentesTurno`, `validarContingencia`, `localStorage`); build de producción en verde (`Initial total 373.29 kB`, `0` warnings, `0` errors). Sabotajes verificados y revertidos: limpieza de caché en `logout()`, fallback *offline* `err.status === 0` en `VecinoReservasTabComponent`, y omisión de `usarBonoAutomatico` en `VecinoTurnoDetailComponent` (2 fallos en `vecino-turno-detail.component.spec.ts`).

## Dudas abiertas pendientes de confirmación
### Pendiente para cierre de sesión y mañana (`008`)
- Confirmación explícita del usuario para crear el commit de documentación en `feat/008-jornada-unica` (dejando `docs/guia-backend.md` intacto fuera del commit).
- Pospuesta para mañana la implementación de `V5__migrar_turnos_a_jornadas.sql`, backend Java (`es.chapuzonbarrio.*`), frontend Angular (`jornadas/`) y verificación completa.
- Pendiente de confirmar en su momento el PR de `feat/006-007-mejoras` hacia `main` (y ejecución de `*IT` con Testcontainers en CI).
