package es.chapuzonbarrio.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import es.chapuzonbarrio.model.AuthResponse;
import es.chapuzonbarrio.model.CrearTurnoRequest;
import es.chapuzonbarrio.model.CrearTurnosLoteRequest;
import es.chapuzonbarrio.model.EstadoTurno;
import es.chapuzonbarrio.model.FranjaTurno;
import es.chapuzonbarrio.model.LoginRequest;
import es.chapuzonbarrio.model.TurnoResponse;
import es.chapuzonbarrio.model.TurnosLoteResponse;
import es.chapuzonbarrio.service.ConflictoAforoTurnoException;
import es.chapuzonbarrio.service.TurnoService;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.List;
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
        "app.jwt.secret=test-secret-de-al-menos-32-bytes-para-turnos-0002",
        "app.jwt.expiration-seconds=10800",
        "app.demo-seed.enabled=true"
})
class TurnoIT {

    private static final String PASSWORD_DEMO = "Demo1234!";

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private TurnoService turnoService;

    @Test
    void deberia_crear_turnos_y_consultarlos_publicamente_ordenados_por_franja() {
        String token = tokenTaquillero();
        LocalDate fecha = LocalDate.of(2026, 7, 15);

        ResponseEntity<TurnoResponse> manana = restTemplate.exchange(
                "/api/taquillero/turnos",
                HttpMethod.POST,
                new HttpEntity<>(new CrearTurnoRequest(
                        fecha, FranjaTurno.MANANA, 100, null, null), cabeceras(token)),
                TurnoResponse.class);

        assertThat(manana.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(manana.getBody()).isNotNull();
        assertThat(manana.getBody().horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(manana.getBody().horaFin()).isEqualTo(LocalTime.of(14, 30));
        assertThat(manana.getBody().plazasOcupadas()).isZero();
        assertThat(manana.getBody().plazasLibres()).isEqualTo(100);
        assertThat(manana.getBody().estado()).isEqualTo(EstadoTurno.ABIERTO);

        ResponseEntity<TurnoResponse> tarde = restTemplate.exchange(
                "/api/taquillero/turnos",
                HttpMethod.POST,
                new HttpEntity<>(new CrearTurnoRequest(
                        fecha, FranjaTurno.TARDE, 80, null, null), cabeceras(token)),
                TurnoResponse.class);
        assertThat(tarde.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(tarde.getBody()).isNotNull();
        assertThat(tarde.getBody().horaInicio()).isEqualTo(LocalTime.of(15, 30));
        assertThat(tarde.getBody().horaFin()).isEqualTo(LocalTime.of(20, 30));

        ResponseEntity<TurnoResponse[]> publicos = restTemplate.getForEntity(
                "/api/turnos?fecha=" + fecha, TurnoResponse[].class);

        assertThat(publicos.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(publicos.getBody()).hasSize(2);
        assertThat(publicos.getBody()[0].franja()).isEqualTo(FranjaTurno.MANANA);
        assertThat(publicos.getBody()[0].plazasLibres()).isEqualTo(100);
        assertThat(publicos.getBody()[1].franja()).isEqualTo(FranjaTurno.TARDE);
        assertThat(publicos.getBody()[1].plazasLibres()).isEqualTo(80);

        ResponseEntity<TurnoResponse[]> vacios = restTemplate.getForEntity(
                "/api/turnos?fecha=2027-01-01", TurnoResponse[].class);
        assertThat(vacios.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(vacios.getBody()).isEmpty();
    }

    @Test
    void deberia_rechazar_duplicados_validaciones_y_accesos_no_autorizados() {
        String tokenTaquillero = tokenTaquillero();
        String tokenVecino = token("vecino@demo.es");
        LocalDate fecha = LocalDate.of(2026, 7, 16);

        CrearTurnoRequest peticion = new CrearTurnoRequest(
                fecha, FranjaTurno.MANANA, 100, null, null);

        assertThat(crearTurno(tokenTaquillero, peticion).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);

        ResponseEntity<String> duplicado = restTemplate.exchange(
                "/api/taquillero/turnos",
                HttpMethod.POST,
                new HttpEntity<>(peticion, cabeceras(tokenTaquillero)),
                String.class);
        assertThat(duplicado.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        ResponseEntity<String> sinToken = restTemplate.exchange(
                "/api/taquillero/turnos",
                HttpMethod.POST,
                new HttpEntity<>(new CrearTurnoRequest(
                        LocalDate.of(2026, 7, 20), FranjaTurno.MANANA, 100, null, null)),
                String.class);
        assertThat(sinToken.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        ResponseEntity<String> conVecino = restTemplate.exchange(
                "/api/taquillero/turnos",
                HttpMethod.POST,
                new HttpEntity<>(new CrearTurnoRequest(
                        LocalDate.of(2026, 7, 20), FranjaTurno.TARDE, 100, null, null),
                        cabeceras(tokenVecino)),
                String.class);
        assertThat(conVecino.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        ResponseEntity<String> horarioInvalido = restTemplate.exchange(
                "/api/taquillero/turnos",
                HttpMethod.POST,
                new HttpEntity<>(new CrearTurnoRequest(
                        LocalDate.of(2026, 7, 21), FranjaTurno.MANANA, 100,
                        LocalTime.of(14, 0), LocalTime.of(13, 0)), cabeceras(tokenTaquillero)),
                String.class);
        assertThat(horarioInvalido.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        ResponseEntity<String> horarioIncompleto = restTemplate.exchange(
                "/api/taquillero/turnos",
                HttpMethod.POST,
                new HttpEntity<>(new CrearTurnoRequest(
                        LocalDate.of(2026, 7, 21), FranjaTurno.MANANA, 100,
                        LocalTime.of(9, 0), null), cabeceras(tokenTaquillero)),
                String.class);
        assertThat(horarioIncompleto.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        ResponseEntity<String> aforoInvalido = restTemplate.exchange(
                "/api/taquillero/turnos",
                HttpMethod.POST,
                new HttpEntity<>(new CrearTurnoRequest(
                        LocalDate.of(2026, 7, 21), FranjaTurno.MANANA, 0, null, null),
                        cabeceras(tokenTaquillero)),
                String.class);
        assertThat(aforoInvalido.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        ResponseEntity<String> sinFecha = restTemplate.getForEntity(
                "/api/turnos", String.class);
        assertThat(sinFecha.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        ResponseEntity<String> fechaInvalida = restTemplate.getForEntity(
                "/api/turnos?fecha=16-07-2026", String.class);
        assertThat(fechaInvalida.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void deberia_actualizar_aforo_y_estado_respetando_plazas_ocupadas() {
        String token = tokenTaquillero();
        LocalDate fecha = LocalDate.of(2026, 7, 17);

        ResponseEntity<TurnoResponse> creado = crearTurno(token, new CrearTurnoRequest(
                fecha, FranjaTurno.MANANA, 100, null, null));
        assertThat(creado.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Long turnoId = creado.getBody().id();

        turnoService.ocuparPlazas(turnoId, 40);

        ResponseEntity<String> aforoInferior = restTemplate.exchange(
                "/api/taquillero/turnos/" + turnoId + "/aforo",
                HttpMethod.PATCH,
                new HttpEntity<>("{\"aforoMaximo\":35}", cabeceras(token)),
                String.class);
        assertThat(aforoInferior.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        TurnoResponse sinCambios = restTemplate.getForEntity(
                "/api/turnos?fecha=" + fecha, TurnoResponse[].class).getBody()[0];
        assertThat(sinCambios.aforoMaximo()).isEqualTo(100);
        assertThat(sinCambios.plazasOcupadas()).isEqualTo(40);

        ResponseEntity<TurnoResponse> aforoSuperior = restTemplate.exchange(
                "/api/taquillero/turnos/" + turnoId + "/aforo",
                HttpMethod.PATCH,
                new HttpEntity<>("{\"aforoMaximo\":120}", cabeceras(token)),
                TurnoResponse.class);
        assertThat(aforoSuperior.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(aforoSuperior.getBody().aforoMaximo()).isEqualTo(120);
        assertThat(aforoSuperior.getBody().plazasLibres()).isEqualTo(80);

        ResponseEntity<String> inexistente = restTemplate.exchange(
                "/api/taquillero/turnos/999999/aforo",
                HttpMethod.PATCH,
                new HttpEntity<>("{\"aforoMaximo\":50}", cabeceras(token)),
                String.class);
        assertThat(inexistente.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        ResponseEntity<TurnoResponse> cerrado = restTemplate.exchange(
                "/api/taquillero/turnos/" + turnoId + "/estado",
                HttpMethod.PATCH,
                new HttpEntity<>("{\"estado\":\"CERRADO\"}", cabeceras(token)),
                TurnoResponse.class);
        assertThat(cerrado.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(cerrado.getBody().estado()).isEqualTo(EstadoTurno.CERRADO);

        assertThatThrownBy(() -> turnoService.ocuparPlazas(turnoId, 1))
                .isInstanceOf(ConflictoAforoTurnoException.class);

        TurnoResponse liberado = turnoService.liberarPlazas(turnoId, 10);
        assertThat(liberado.plazasOcupadas()).isEqualTo(30);

        ResponseEntity<String> estadoInexistente = restTemplate.exchange(
                "/api/taquillero/turnos/999999/estado",
                HttpMethod.PATCH,
                new HttpEntity<>("{\"estado\":\"ABIERTO\"}", cabeceras(token)),
                String.class);
        assertThat(estadoInexistente.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void deberia_rechazar_en_postgresql_plazas_fuera_de_rango_y_duplicados() {
        String token = tokenTaquillero();
        LocalDate fecha = LocalDate.of(2026, 7, 18);

        ResponseEntity<TurnoResponse> creado = crearTurno(token, new CrearTurnoRequest(
                fecha, FranjaTurno.MANANA, 5, null, null));
        assertThat(creado.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Long turnoId = creado.getBody().id();

        assertThatThrownBy(() -> jdbcTemplate.update(
                "UPDATE turnos SET plazas_ocupadas = aforo_maximo + 1 WHERE id = ?", turnoId))
                .isInstanceOf(DataAccessException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "UPDATE turnos SET plazas_ocupadas = -1 WHERE id = ?", turnoId))
                .isInstanceOf(DataAccessException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO turnos (fecha, franja, hora_inicio, hora_fin, aforo_maximo) "
                        + "VALUES (?, 'MANANA', '10:00', '14:30', 10)", fecha))
                .isInstanceOf(DataAccessException.class);

        Integer ocupadas = jdbcTemplate.queryForObject(
                "SELECT plazas_ocupadas FROM turnos WHERE id = ?", Integer.class, turnoId);
        assertThat(ocupadas).isZero();
    }

    @Test
    void deberia_permitir_solo_una_ocupacion_concurrente_de_la_ultima_plaza() throws Exception {
        String token = tokenTaquillero();
        LocalDate fecha = LocalDate.of(2026, 7, 19);

        ResponseEntity<TurnoResponse> creado = crearTurno(token, new CrearTurnoRequest(
                fecha, FranjaTurno.TARDE, 10, null, null));
        Long turnoId = creado.getBody().id();
        turnoService.ocuparPlazas(turnoId, 9);

        int hilos = 2;
        ExecutorService executor = Executors.newFixedThreadPool(hilos);
        CountDownLatch listos = new CountDownLatch(hilos);
        CountDownLatch salida = new CountDownLatch(1);
        List<Future<Throwable>> resultados = new ArrayList<>();

        try {
            for (int i = 0; i < hilos; i++) {
                resultados.add(executor.submit(() -> {
                    listos.countDown();
                    salida.await();
                    try {
                        turnoService.ocuparPlazas(turnoId, 1);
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
                    ConflictoAforoTurnoException.class,
                    OptimisticLockingFailureException.class);
        } finally {
            salida.countDown();
            executor.shutdownNow();
        }

        Integer ocupadas = jdbcTemplate.queryForObject(
                "SELECT plazas_ocupadas FROM turnos WHERE id = ?", Integer.class, turnoId);
        Integer fueraDeRango = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM turnos WHERE plazas_ocupadas > aforo_maximo", Integer.class);
        assertThat(ocupadas).isEqualTo(10);
        assertThat(fueraDeRango).isZero();
    }

    @Test
    void deberia_crear_turnos_en_lote_omitiendo_los_existentes_y_consultar_por_id() {
        String token = tokenTaquillero();
        LocalDate desde = LocalDate.of(2026, 8, 1);
        LocalDate hasta = desde.plusDays(2);
        TurnoResponse existente = crearTurno(token,
                new CrearTurnoRequest(desde, FranjaTurno.MANANA, 100, null, null)).getBody();
        assertThat(existente).isNotNull();

        ResponseEntity<TurnosLoteResponse> lote = restTemplate.exchange(
                "/api/taquillero/turnos/lote", HttpMethod.POST,
                new HttpEntity<>(new CrearTurnosLoteRequest(
                        desde, hasta, 100, 80, null, null, null, null), cabeceras(token)),
                TurnosLoteResponse.class);
        assertThat(lote.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(lote.getBody()).isNotNull();
        assertThat(lote.getBody().totalCreados()).isEqualTo(5);
        assertThat(lote.getBody().totalOmitidos()).isEqualTo(1);
        assertThat(lote.getBody().creados()).hasSize(5);

        ResponseEntity<String> fueraDeRango = restTemplate.exchange(
                "/api/taquillero/turnos/lote", HttpMethod.POST,
                new HttpEntity<>(new CrearTurnosLoteRequest(
                        desde, desde.plusDays(14), 100, 80, null, null, null, null),
                        cabeceras(token)),
                String.class);
        assertThat(fueraDeRango.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        ResponseEntity<TurnoResponse> detalle = restTemplate.exchange(
                "/api/turnos/" + existente.id(), HttpMethod.GET,
                HttpEntity.EMPTY, TurnoResponse.class);
        assertThat(detalle.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(detalle.getBody()).isNotNull();
        assertThat(detalle.getBody().fecha()).isEqualTo(desde);
        assertThat(detalle.getBody().franja()).isEqualTo(FranjaTurno.MANANA);

        ResponseEntity<String> inexistente = restTemplate.exchange(
                "/api/turnos/999999", HttpMethod.GET, HttpEntity.EMPTY, String.class);
        assertThat(inexistente.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    private ResponseEntity<TurnoResponse> crearTurno(String token, CrearTurnoRequest peticion) {
        return restTemplate.exchange(
                "/api/taquillero/turnos",
                HttpMethod.POST,
                new HttpEntity<>(peticion, cabeceras(token)),
                TurnoResponse.class);
    }

    private String tokenTaquillero() {
        return token("taquillero@demo.es");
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
