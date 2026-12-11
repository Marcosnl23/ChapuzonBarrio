package es.chapuzonbarrio.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import es.chapuzonbarrio.model.AuthResponse;
import es.chapuzonbarrio.model.CrearJornadaRequest;
import es.chapuzonbarrio.model.CrearJornadasLoteRequest;
import es.chapuzonbarrio.model.EstadoJornada;
import es.chapuzonbarrio.model.JornadaResponse;
import es.chapuzonbarrio.model.JornadasLoteResponse;
import es.chapuzonbarrio.model.LoginRequest;
import es.chapuzonbarrio.service.ConflictoAforoJornadaException;
import es.chapuzonbarrio.service.JornadaService;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@TestPropertySource(properties = {
        "app.jwt.secret=test-secret-de-al-menos-32-bytes-para-jornadas-0008",
        "app.jwt.expiration-seconds=10800",
        "app.demo-seed.enabled=true"
})
class JornadaIT {

    private static final String PASSWORD_DEMO = "Demo1234!";
    private static final LocalTime APERTURA_POR_DEFECTO = LocalTime.of(10, 0);
    private static final LocalTime CIERRE_POR_DEFECTO = LocalTime.of(20, 30);

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private JornadaService jornadaService;

    @Test
    void deberia_aplicar_migracion_v5_con_tabla_jornadas_rls_y_restricciones() {
        Integer migracion = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM flyway_schema_history WHERE version = '5' AND success",
                Integer.class);
        assertThat(migracion).isEqualTo(1);

        Integer tablaJornadas = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM information_schema.tables "
                        + "WHERE table_schema = 'public' AND table_name = 'jornadas'",
                Integer.class);
        assertThat(tablaJornadas).isEqualTo(1);

        Integer tablaTurnos = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM information_schema.tables "
                        + "WHERE table_schema = 'public' AND table_name = 'turnos'",
                Integer.class);
        assertThat(tablaTurnos).isZero();

        Boolean rls = jdbcTemplate.queryForObject(
                "SELECT relrowsecurity FROM pg_class WHERE relname = 'jornadas'", Boolean.class);
        assertThat(rls).isTrue();

        for (String restriccion : List.of(
                "jornadas_pkey",
                "jornadas_fecha_unique",
                "jornadas_aforo_maximo_check",
                "jornadas_horario_check",
                "jornadas_plazas_ocupadas_check",
                "jornadas_estado_check")) {
            Integer existe = jdbcTemplate.queryForObject(
                    "SELECT count(*) FROM pg_constraint WHERE conname = ?",
                    Integer.class, restriccion);
            assertThat(existe).as("restricción %s", restriccion).isEqualTo(1);
        }

        Integer franja = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM information_schema.columns "
                        + "WHERE table_schema = 'public' AND table_name = 'jornadas' "
                        + "AND column_name = 'franja'",
                Integer.class);
        assertThat(franja).isZero();

        for (String columna : List.of("jornada_id")) {
            Integer existe = jdbcTemplate.queryForObject(
                    "SELECT count(*) FROM information_schema.columns "
                            + "WHERE table_schema = 'public' AND table_name = 'reservas' "
                            + "AND column_name = ?",
                    Integer.class, columna);
            assertThat(existe).as("columna %s", columna).isEqualTo(1);
        }

        for (String indice : List.of(
                "reservas_jornada_id_idx",
                "reservas_vecino_jornada_activa_uidx")) {
            Integer existe = jdbcTemplate.queryForObject(
                    "SELECT count(*) FROM pg_indexes WHERE tablename = 'reservas' "
                            + "AND indexname = ?",
                    Integer.class, indice);
            assertThat(existe).as("índice %s", indice).isEqualTo(1);
        }
    }

    @Test
    void deberia_crear_jornada_con_horario_por_defecto_y_consultarla_publicamente() {
        String token = tokenTaquillero();
        LocalDate fecha = LocalDate.of(2026, 7, 15);

        ResponseEntity<JornadaResponse> creada = crearJornada(token, new CrearJornadaRequest(
                fecha, 180, null, null));

        assertThat(creada.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(creada.getBody()).isNotNull();
        assertThat(creada.getBody().fecha()).isEqualTo(fecha);
        assertThat(creada.getBody().horaInicio()).isEqualTo(APERTURA_POR_DEFECTO);
        assertThat(creada.getBody().horaFin()).isEqualTo(CIERRE_POR_DEFECTO);
        assertThat(creada.getBody().plazasOcupadas()).isZero();
        assertThat(creada.getBody().plazasLibres()).isEqualTo(180);
        assertThat(creada.getBody().estado()).isEqualTo(EstadoJornada.ABIERTO);

        ResponseEntity<JornadaResponse[]> porFecha = restTemplate.getForEntity(
                "/api/jornadas?fecha=" + fecha, JornadaResponse[].class);
        assertThat(porFecha.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(porFecha.getBody()).hasSize(1);
        assertThat(porFecha.getBody()[0].id()).isEqualTo(creada.getBody().id());

        ResponseEntity<JornadaResponse[]> vacias = restTemplate.getForEntity(
                "/api/jornadas?fecha=2027-01-01", JornadaResponse[].class);
        assertThat(vacias.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(vacias.getBody()).isEmpty();

        ResponseEntity<JornadaResponse> detalle = restTemplate.exchange(
                "/api/jornadas/" + creada.getBody().id(), HttpMethod.GET,
                HttpEntity.EMPTY, JornadaResponse.class);
        assertThat(detalle.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(detalle.getBody()).isNotNull();
        assertThat(detalle.getBody().fecha()).isEqualTo(fecha);

        ResponseEntity<String> inexistente = restTemplate.exchange(
                "/api/jornadas/999999", HttpMethod.GET, HttpEntity.EMPTY, String.class);
        assertThat(inexistente.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void deberia_listar_jornadas_por_rango_ordenado_y_rechazar_rangos_invalidos() {
        String token = tokenTaquillero();
        LocalDate desde = LocalDate.of(2026, 8, 1);

        crearJornada(token, new CrearJornadaRequest(desde.plusDays(2), 50, null, null));
        crearJornada(token, new CrearJornadaRequest(desde, 40, null, null));
        crearJornada(token, new CrearJornadaRequest(desde.plusDays(1), 60, null, null));

        ResponseEntity<JornadaResponse[]> rango = restTemplate.getForEntity(
                "/api/jornadas?fechaDesde=" + desde + "&fechaHasta=" + desde.plusDays(6),
                JornadaResponse[].class);
        assertThat(rango.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(rango.getBody()).hasSize(3);
        assertThat(rango.getBody()[0].fecha()).isEqualTo(desde);
        assertThat(rango.getBody()[1].fecha()).isEqualTo(desde.plusDays(1));
        assertThat(rango.getBody()[2].fecha()).isEqualTo(desde.plusDays(2));

        assertThat(restTemplate.getForEntity(
                "/api/jornadas?fechaDesde=" + desde + "&fechaHasta=" + desde.plusDays(31),
                String.class).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(restTemplate.getForEntity(
                "/api/jornadas?fechaDesde=" + desde.plusDays(1) + "&fechaHasta=" + desde,
                String.class).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(restTemplate.getForEntity(
                "/api/jornadas?fechaDesde=" + desde, String.class).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(restTemplate.getForEntity(
                "/api/jornadas", String.class).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(restTemplate.getForEntity(
                "/api/jornadas?fecha=" + desde + "&fechaDesde=" + desde
                        + "&fechaHasta=" + desde.plusDays(1), String.class).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(restTemplate.getForEntity(
                "/api/jornadas?fecha=16-07-2026", String.class).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void deberia_rechazar_campos_invalidos_duplicados_y_accesos_no_autorizados() {
        String tokenTaquillero = tokenTaquillero();
        String tokenVecino = tokenVecino();
        LocalDate fecha = LocalDate.of(2026, 7, 16);

        assertThat(crearJornada(tokenTaquillero,
                new CrearJornadaRequest(fecha, 100, null, null)).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);

        assertThat(crearJornada(tokenTaquillero,
                new CrearJornadaRequest(fecha, 80, null, null)).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);

        assertThat(crearJornada(tokenTaquillero,
                new CrearJornadaRequest(fecha.plusDays(1), 100,
                        LocalTime.of(14, 0), LocalTime.of(13, 0))).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(crearJornada(tokenTaquillero,
                new CrearJornadaRequest(fecha.plusDays(1), 100,
                        LocalTime.of(9, 0), null)).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(crearJornada(tokenTaquillero,
                new CrearJornadaRequest(fecha.plusDays(1), 100,
                        null, LocalTime.of(20, 0))).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(crearJornada(tokenTaquillero,
                new CrearJornadaRequest(fecha.plusDays(1), 0, null, null)).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(crearJornada(tokenTaquillero,
                new CrearJornadaRequest(null, 100, null, null)).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        ResponseEntity<String> sinToken = restTemplate.exchange(
                "/api/taquillero/jornadas", HttpMethod.POST,
                new HttpEntity<>(new CrearJornadaRequest(
                        fecha.plusDays(2), 100, null, null)),
                String.class);
        assertThat(sinToken.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        ResponseEntity<String> conVecino = restTemplate.exchange(
                "/api/taquillero/jornadas", HttpMethod.POST,
                new HttpEntity<>(new CrearJornadaRequest(
                        fecha.plusDays(2), 100, null, null), cabeceras(tokenVecino)),
                String.class);
        assertThat(conVecino.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void deberia_actualizar_aforo_y_estado_respetando_plazas_ocupadas() {
        String token = tokenTaquillero();
        LocalDate fecha = LocalDate.of(2026, 7, 17);

        ResponseEntity<JornadaResponse> creada = crearJornada(token,
                new CrearJornadaRequest(fecha, 100, null, null));
        assertThat(creada.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Long jornadaId = creada.getBody().id();

        jornadaService.ocuparPlazas(jornadaId, 40);

        ResponseEntity<String> aforoInferior = restTemplate.exchange(
                "/api/taquillero/jornadas/" + jornadaId + "/aforo", HttpMethod.PATCH,
                new HttpEntity<>("{\"aforoMaximo\":35}", cabeceras(token)),
                String.class);
        assertThat(aforoInferior.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        JornadaResponse sinCambios = restTemplate.getForEntity(
                "/api/jornadas?fecha=" + fecha, JornadaResponse[].class).getBody()[0];
        assertThat(sinCambios.aforoMaximo()).isEqualTo(100);
        assertThat(sinCambios.plazasOcupadas()).isEqualTo(40);

        ResponseEntity<JornadaResponse> aforoSuperior = restTemplate.exchange(
                "/api/taquillero/jornadas/" + jornadaId + "/aforo", HttpMethod.PATCH,
                new HttpEntity<>("{\"aforoMaximo\":120}", cabeceras(token)),
                JornadaResponse.class);
        assertThat(aforoSuperior.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(aforoSuperior.getBody()).isNotNull();
        assertThat(aforoSuperior.getBody().aforoMaximo()).isEqualTo(120);
        assertThat(aforoSuperior.getBody().plazasLibres()).isEqualTo(80);

        ResponseEntity<String> inexistente = restTemplate.exchange(
                "/api/taquillero/jornadas/999999/aforo", HttpMethod.PATCH,
                new HttpEntity<>("{\"aforoMaximo\":50}", cabeceras(token)),
                String.class);
        assertThat(inexistente.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        ResponseEntity<JornadaResponse> cerrada = restTemplate.exchange(
                "/api/taquillero/jornadas/" + jornadaId + "/estado", HttpMethod.PATCH,
                new HttpEntity<>("{\"estado\":\"CERRADO\"}", cabeceras(token)),
                JornadaResponse.class);
        assertThat(cerrada.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(cerrada.getBody()).isNotNull();
        assertThat(cerrada.getBody().estado()).isEqualTo(EstadoJornada.CERRADO);

        assertThatThrownBy(() -> jornadaService.ocuparPlazas(jornadaId, 1))
                .isInstanceOf(ConflictoAforoJornadaException.class);

        JornadaResponse liberada = jornadaService.liberarPlazas(jornadaId, 10);
        assertThat(liberada.plazasOcupadas()).isEqualTo(30);

        ResponseEntity<String> estadoInexistente = restTemplate.exchange(
                "/api/taquillero/jornadas/999999/estado", HttpMethod.PATCH,
                new HttpEntity<>("{\"estado\":\"ABIERTO\"}", cabeceras(token)),
                String.class);
        assertThat(estadoInexistente.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void deberia_crear_lote_de_treinta_y_un_dias_omitiendo_las_existentes() {
        String token = tokenTaquillero();
        LocalDate desde = LocalDate.of(2026, 9, 1);
        LocalDate hasta = desde.plusDays(30);

        crearJornada(token, new CrearJornadaRequest(desde, 100, null, null));
        crearJornada(token, new CrearJornadaRequest(desde.plusDays(10), 100, null, null));
        crearJornada(token, new CrearJornadaRequest(desde.plusDays(20), 100, null, null));

        ResponseEntity<JornadasLoteResponse> lote = restTemplate.exchange(
                "/api/taquillero/jornadas/lote", HttpMethod.POST,
                new HttpEntity<>(new CrearJornadasLoteRequest(
                        desde, hasta, 100, null, null), cabeceras(token)),
                JornadasLoteResponse.class);

        assertThat(lote.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(lote.getBody()).isNotNull();
        assertThat(lote.getBody().totalCreados()).isEqualTo(28);
        assertThat(lote.getBody().totalOmitidas()).isEqualTo(3);
        assertThat(lote.getBody().creadas()).hasSize(28);
        assertThat(lote.getBody().creadas().get(0).horaInicio())
                .isEqualTo(APERTURA_POR_DEFECTO);
        assertThat(lote.getBody().creadas().get(0).horaFin()).isEqualTo(CIERRE_POR_DEFECTO);

        ResponseEntity<String> fueraDeRango = restTemplate.exchange(
                "/api/taquillero/jornadas/lote", HttpMethod.POST,
                new HttpEntity<>(new CrearJornadasLoteRequest(
                        desde, hasta.plusDays(1), 100, null, null), cabeceras(token)),
                String.class);
        assertThat(fueraDeRango.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void deberia_rechazar_en_postgresql_plazas_fuera_de_rango_y_fechas_duplicadas() {
        String token = tokenTaquillero();
        LocalDate fecha = LocalDate.of(2026, 7, 18);

        ResponseEntity<JornadaResponse> creada = crearJornada(token,
                new CrearJornadaRequest(fecha, 5, null, null));
        assertThat(creada.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Long jornadaId = creada.getBody().id();

        assertThatThrownBy(() -> jdbcTemplate.update(
                "UPDATE jornadas SET plazas_ocupadas = aforo_maximo + 1 WHERE id = ?",
                jornadaId))
                .isInstanceOf(DataAccessException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "UPDATE jornadas SET plazas_ocupadas = -1 WHERE id = ?", jornadaId))
                .isInstanceOf(DataAccessException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO jornadas (fecha, hora_inicio, hora_fin, aforo_maximo) "
                        + "VALUES (?, '10:00', '20:30', 10)", fecha))
                .isInstanceOf(DataAccessException.class);

        Integer ocupadas = jdbcTemplate.queryForObject(
                "SELECT plazas_ocupadas FROM jornadas WHERE id = ?", Integer.class, jornadaId);
        assertThat(ocupadas).isZero();
    }

    @Test
    void deberia_permitir_solo_una_ocupacion_concurrente_de_la_ultima_plaza() throws Exception {
        String token = tokenTaquillero();
        LocalDate fecha = LocalDate.of(2026, 7, 19);

        ResponseEntity<JornadaResponse> creada = crearJornada(token,
                new CrearJornadaRequest(fecha, 10, null, null));
        assertThat(creada.getBody()).isNotNull();
        Long jornadaId = creada.getBody().id();
        jornadaService.ocuparPlazas(jornadaId, 9);

        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch listos = new CountDownLatch(2);
        CountDownLatch salida = new CountDownLatch(1);
        List<Future<Throwable>> resultados = new ArrayList<>();

        try {
            for (int i = 0; i < 2; i++) {
                resultados.add(executor.submit(() -> {
                    listos.countDown();
                    salida.await();
                    try {
                        jornadaService.ocuparPlazas(jornadaId, 1);
                        return null;
                    } catch (Throwable fallo) {
                        return fallo;
                    }
                }));
            }
            assertThat(listos.await(10, TimeUnit.SECONDS)).isTrue();
            salida.countDown();

            List<Throwable> fallos = new ArrayList<>();
            int exitos = 0;
            for (Future<Throwable> resultado : resultados) {
                Throwable fallo = resultado.get(20, TimeUnit.SECONDS);
                if (fallo == null) {
                    exitos++;
                } else {
                    fallos.add(fallo);
                }
            }

            assertThat(exitos).isEqualTo(1);
            assertThat(fallos).hasSize(1);
            assertThat(fallos.get(0)).isInstanceOfAny(
                    ConflictoAforoJornadaException.class,
                    OptimisticLockingFailureException.class);
        } finally {
            salida.countDown();
            executor.shutdownNow();
        }

        Integer ocupadas = jdbcTemplate.queryForObject(
                "SELECT plazas_ocupadas FROM jornadas WHERE id = ?", Integer.class, jornadaId);
        Integer fueraDeRango = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM jornadas WHERE plazas_ocupadas > aforo_maximo",
                Integer.class);
        assertThat(ocupadas).isEqualTo(10);
        assertThat(fueraDeRango).isZero();
    }

    private ResponseEntity<JornadaResponse> crearJornada(
            String token, CrearJornadaRequest peticion) {
        return restTemplate.exchange(
                "/api/taquillero/jornadas",
                HttpMethod.POST,
                new HttpEntity<>(peticion, cabeceras(token)),
                JornadaResponse.class);
    }

    private String tokenTaquillero() {
        return token("taquillero@demo.es");
    }

    private String tokenVecino() {
        return token("vecino@demo.es");
    }

    private String token(String email) {
        ResponseEntity<AuthResponse> login = restTemplate.postForEntity(
                "/api/auth/login",
                new LoginRequest(email, PASSWORD_DEMO),
                AuthResponse.class);
        assertThat(login.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(login.getBody()).isNotNull();
        return login.getBody().token();
    }

    private HttpHeaders cabeceras(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        headers.setContentType(MediaType.APPLICATION_JSON);
        return headers;
    }
}
