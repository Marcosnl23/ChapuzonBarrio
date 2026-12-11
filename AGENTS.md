<!--
  Contexto estándar del proyecto para asistentes de IA (Codex CLI, Claude Code,
  Gemini CLI y similares). Si usas varias herramientas, crea un CLAUDE.md y/o
  un GEMINI.md que contengan únicamente la línea:

      @AGENTS.md

  Así hay un único contexto y no varias copias que acaben contradiciéndose.

  Fuentes de verdad del proyecto: README.md, docs/ficha.md, specs/ y
  docs/adr/. Este fichero resume el contexto, no sustituye a esas fuentes.
-->

# Contexto del proyecto

ChapuzónBarrio es un sistema de reserva de entradas y gestión de bonos para la
piscina municipal del barrio. Resuelve las colas en taquilla, los desplazamientos
en vano cuando se completa el aforo y la pérdida de cartulinas físicas de abono,
garantizando el control estricto de plazas por jornada diaria y el acceso rápido mediante
código QR.

Arquitectura prevista: backend en Spring Boot que expone una API REST y frontend
en Angular que la consume. Base de datos PostgreSQL alojada en Supabase.
Autenticación *stateless* con JWT y autorización por rol (`VECINO`,
`TAQUILLERO`). Entradas emitidas como tokens QR firmados (HMAC-SHA256) y
validables en puerta sin estado. Bloqueo optimista (`@Version`) en las jornadas de
aforo para evitar *overbooking* concurrente.

Dominio:

- La piscina opera con una jornada única diaria (`10:00–20:30` por defecto,
  horario y aforo máximo configurables por fecha). Una reserva o venta que
  supere las plazas libres debe rechazarse con `409 Conflict`.
- Un vecino solo puede tener 1 reserva activa por jornada (día) y un máximo de
  4 entradas por operación (1 titular + hasta 3 acompañantes o menores).
- Las entradas pueden canjearse descontando usos de un bono activo (10 o 20
  baños). Un bono caducado o con usos insuficientes para el grupo se rechaza sin
  dejar saldo negativo.
- Si el vecino cancela con al menos 2 horas de antelación respecto al inicio de
  la jornada (apertura del día), recupera el uso del bono y la plaza vuelve al
  aforo disponible. Pasada esa ventana, el uso se pierde.

La lógica de negocio vive en el backend; el frontend no debe duplicar reglas de
validación que ya existen ahí.

Fuera de alcance (no implementar sin que se pida explícitamente): pasarela de
pago real con tarjeta o Bizum, cursos de natación, alquiler de hamacas, gestión
de bar/cafetería, app móvil nativa iOS/Android y notificaciones por SMS o
WhatsApp.

# Stack y versiones

- Java 21, Spring Boot 3.4.x, Maven (wrapper `./mvnw`).
- Spring MVC, Spring Data JPA y Spring Security con JWT.
- Angular 19 con componentes standalone y signals.
- TypeScript.
- PostgreSQL en Supabase.
- Node.js 22 LTS para el tooling del frontend.
- Tests: JUnit 5 + Mockito y Testcontainers para integración SQL en backend;
  Vitest para servicios y guardias en frontend.

# Comandos habituales

```bash
# Configuración local (sin secretos en el repo)
cp .env.example .env          # DATABASE_URL y JWT_SECRETO

# Backend: ejecutar tests
cd backend && ./mvnw test

# Backend: unitarios + integración SQL (Testcontainers)
cd backend && ./mvnw verify

# Backend: arrancar en local (API en http://localhost:8080)
cd backend && ./mvnw spring-boot:run

# Frontend: instalar dependencias y arrancar (http://localhost:4200)
cd frontend && npm ci
cd frontend && npm start

# Frontend: ejecutar tests
cd frontend && npx ng test --watch=false
```

# Convenciones de código

- Backend: paquetes organizados por capas técnicas bajo
  `es.chapuzonbarrio` (`controller`, `filter`, `model`, `repository`,
  `security`, `service`), con `ChapuzonBarrioApplication` en la raíz y los
  tests en estructura espejo bajo `src/test/java/es/chapuzonbarrio/`.
- Nombres de tests en backend y frontend: `deberia_<comportamiento_esperado>`
  (JUnit 5, con `@DisplayName` si el nombre del método no es suficientemente
  claro). Cada regla de negocio de `docs/ficha.md` y cada criterio de aceptación
  de `specs/` debe tener su test automatizado.
- Frontend: componentes standalone, sin NgModules nuevos; estado con signals.
- Commits: siguen la [Convención de commits](#convención-de-commits).
- Sin secretos en el repo: la base de datos y el secreto JWT se configuran por
  variables de entorno (`DATABASE_URL`, `JWT_SECRETO`).

# Convención de commits

Formato [Conventional Commits](https://www.conventionalcommits.org/):

```
tipo(alcance opcional): descripción breve en presente

Cuerpo opcional con más detalle, si hace falta explicar el porqué
y no solo el qué.
```

Tipos habituales:

| Tipo | Cuándo usarlo |
|---|---|
| `feat` | Añades una funcionalidad nueva que el usuario puede notar |
| `fix` | Corriges un comportamiento incorrecto |
| `docs` | Cambios solo en documentación (README, comentarios, specs) |
| `refactor` | Cambias cómo está escrito el código sin cambiar su comportamiento |
| `test` | Añades o corriges tests, sin tocar código de producción |
| `chore` | Tareas de mantenimiento: dependencias, configuración, CI |

Reglas para la descripción:

- En presente, como una orden: "añade", "corrige", "elimina"; no "añadido"
  ni "añadiendo". Debe completar la frase "si se aplica este commit, se...".
- Sin punto final.
- Máximo unas 72 caracteres en la primera línea. Si hace falta más detalle,
  usa el cuerpo tras una línea en blanco.
- Describe el efecto, no el proceso: "fix: corrige el cálculo de plazas
  libres" es mejor que "fix: cambio en TurnoService.java".
- Un commit atómico por cambio. Si no cabe en una sola frase clara, divídelo.
  No mezcles cambios sin relación (por ejemplo, funcionalidad + README +
  dependencias).
- Commits pequeños y frecuentes, escritos justo después del cambio.

Ejemplos:

```
feat: añade validación de aforo por turno
fix(reservas): libera la plaza al cancelar dentro de la ventana
docs: documenta el flujo de validación del QR
refactor: extrae la lógica de bonos a un servicio propio
test: cubre el rechazo de bonos caducados
chore: actualiza el wrapper de Maven
```

# Cómo quiero que trabajes

- **Usa siempre la skill `ponycave-plus` para responderme** (comunicación
  terse, conservación de tokens y salvaguardas de ingeniería).
- **Para desarrollar el frontend, usa las skills `design-taste-frontend` e
  `impeccable`**: dirección visual, jerarquía, tipografía, UX, accesibilidad,
  motion y polish. No entregues UI genérica o de plantilla.
- La spec manda: implementa lo que dicen `specs/` y `docs/ficha.md`, ni más ni
  menos. Si una regla no está en la spec, primero se discute y se escribe; no la
  asumas.
- Tests primero: cada criterio de aceptación tiene su test antes del código y
  debe verse fallar. No toques un test para que pase: arregla el código o
  discute la spec.
- Antes de tocar código en una tarea que no sea trivial, dime en dos o tres
  frases qué vas a hacer y espera mi confirmación.
- Si una petición es ambigua sobre una regla de negocio (por ejemplo, qué pasa
  con una reserva si el turno asociado se cancela), pregúntame en vez de asumir
  el comportamiento más común.
- No inventes endpoints ni columnas de base de datos que no existan:
  compruébalo en el código o pregúntame antes de asumirlo.
- Cuando termines una tarea, ejecuta los tests relacionados antes de decir que
  está lista y aplica la prueba de sabotaje: si inviertes una condición y ningún
  test falla, el test no vale.
- Las decisiones difíciles de revertir se registran en un ADR (`docs/adr/`).
- Deja constancia en el PR: qué cambia, cómo lo has verificado y qué hizo la IA.

# Flujo de trabajo con IA: Orquestador / Ejecutor

- **Orquestador (Antigravity):** lee `README.md`, `docs/ficha.md` y `specs/`;
  descompone el trabajo en tareas pequeñas; define contratos y criterios de
  aceptación; delega la implementación en OpenCode; revisa su salida; pregunta
  al usuario ante cualquier ambigüedad y mantiene actualizado `memory.md`. No
  implementa código directamente.
- **Ejecutor (OpenCode):** recibe una tarea concreta del Orquestador e
  implementa una sola tarea cada vez, respetando los contratos y la spec; no
  amplía el alcance ni cambia la arquitectura por iniciativa propia; ejecuta los
  tests y reporta la verificación. Aplica `ponycave-plus` y, en frontend,
  `design-taste-frontend` + `impeccable`.

# Memoria por rama (memory.md)

`memory.md` (en la raíz del repo) registra la trazabilidad del trabajo por rama:

- decisiones tomadas y su motivo;
- estado actual de la tarea (pendiente, en curso, bloqueada, terminada);
- contratos acordados;
- tests ejecutados y resultado;
- dudas abiertas pendientes de confirmación.

Mantén ese fichero actualizado al cerrar cada tarea.

# Lo que NO debes hacer

- No modifiques `docs/adr/` sin que te lo pida explícitamente: esos documentos
  registran decisiones ya tomadas y discutidas.
- No cambies la versión de Java, Spring Boot, Angular, PostgreSQL o Node sin
  confirmármelo antes.
- No hagas `git push` sin preguntarme y recibir mi confirmación explícita antes.
  Tampoco reescribas historial compartido bajo ningún concepto.
- No inventes endpoints ni columnas de base de datos que no existan:
  compruébalo en el código o pregúntame antes de asumirlo.
- No implementes funcionalidades fuera de alcance (pagos reales, SMS/WhatsApp,
  app nativa, cursos, hamacas, bar) sin que te lo pida explícitamente.
- No dupliques en el frontend reglas de negocio que ya valida el backend.
- No subas secretos, credenciales ni ficheros `.env` al repositorio.
- No modifiques tests para que pasen ni elimines cobertura para dar una tarea
  por terminada.
