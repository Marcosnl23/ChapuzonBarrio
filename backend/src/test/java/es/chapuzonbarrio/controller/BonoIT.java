package es.chapuzonbarrio.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import es.chapuzonbarrio.model.AuthResponse;
import es.chapuzonbarrio.model.BonoResponse;
import es.chapuzonbarrio.model.ComprarBonoRequest;
import es.chapuzonbarrio.model.EmitirBonoTaquillaRequest;
import es.chapuzonbarrio.model.EstadoBono;
import es.chapuzonbarrio.model.LoginRequest;
import es.chapuzonbarrio.model.RegisterRequest;
import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.service.BonoService;
import es.chapuzonbarrio.service.SaldoBonoInsuficienteException;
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
        "app.jwt.secret=test-secret-de-al-menos-32-bytes-para-bonos-0003",
        "app.jwt.expiration-seconds=10800",
        "app.demo-seed.enabled=true",
        "app.bonos.validez-dias=90"
})
class BonoIT {

    private static final String PASSWORD_DEMO = "Demo1234!";
    private static final String PASSWORD_NUEVO = "ClaveSegura1!";

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private BonoService bonoService;

    @Test
    void deberia_comprar_bonos_y_emitirlos_en_taquilla_para_multiples_bonos_activos() {
        String emailVecino = "bonos-flujo@demo.es";
        String tokenVecino = tokenVecinoNuevo(emailVecino);
        String tokenTaquillero = tokenTaquillero();

        BonoResponse diez = comprarBono(tokenVecino, TipoBono.DIEZ_BANOS);
        assertThat(diez.usosTotales()).isEqualTo(10);
        assertThat(diez.usosRestantes()).isEqualTo(10);
        assertThat(diez.fechaCaducidad()).isEqualTo(diez.fechaCompra().plusDays(90));
        assertThat(diez.estado()).isEqualTo(EstadoBono.ACTIVO);

        BonoResponse veinte = comprarBono(tokenVecino, TipoBono.VEINTE_BANOS);
        assertThat(veinte.usosTotales()).isEqualTo(20);
        assertThat(veinte.usosRestantes()).isEqualTo(20);
        assertThat(veinte.estado()).isEqualTo(EstadoBono.ACTIVO);

        ResponseEntity<BonoResponse[]> propios = restTemplate.exchange(
                "/api/vecino/bonos",
                HttpMethod.GET,
                new HttpEntity<>(cabeceras(tokenVecino)),
                BonoResponse[].class);
        assertThat(propios.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(propios.getBody()).hasSize(2);
        assertThat(propios.getBody())
                .allMatch(bono -> bono.usuarioId().equals(diez.usuarioId()));
        assertThat(propios.getBody())
                .allMatch(bono -> bono.estado() == EstadoBono.ACTIVO);

        ResponseEntity<BonoResponse> emitido = restTemplate.exchange(
                "/api/taquillero/bonos",
                HttpMethod.POST,
                new HttpEntity<>(new EmitirBonoTaquillaRequest(emailVecino, TipoBono.DIEZ_BANOS),
                        cabeceras(tokenTaquillero)),
                BonoResponse.class);
        assertThat(emitido.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(emitido.getBody()).isNotNull();
        assertThat(emitido.getBody().usuarioId()).isEqualTo(diez.usuarioId());

        ResponseEntity<BonoResponse[]> delVecino = restTemplate.exchange(
                "/api/taquillero/bonos?emailVecino=" + emailVecino,
                HttpMethod.GET,
                new HttpEntity<>(cabeceras(tokenTaquillero)),
                BonoResponse[].class);
        assertThat(delVecino.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(delVecino.getBody()).hasSize(3);

        ResponseEntity<String> usuarioInexistente = restTemplate.exchange(
                "/api/taquillero/bonos",
                HttpMethod.POST,
                new HttpEntity<>(new EmitirBonoTaquillaRequest("nadie@demo.es", TipoBono.DIEZ_BANOS),
                        cabeceras(tokenTaquillero)),
                String.class);
        assertThat(usuarioInexistente.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        ResponseEntity<String> destinoNoVecino = restTemplate.exchange(
                "/api/taquillero/bonos",
                HttpMethod.POST,
                new HttpEntity<>(new EmitirBonoTaquillaRequest("taquillero@demo.es", TipoBono.DIEZ_BANOS),
                        cabeceras(tokenTaquillero)),
                String.class);
        assertThat(destinoNoVecino.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        ResponseEntity<String> vecinoEnTaquillero = restTemplate.exchange(
                "/api/taquillero/bonos?emailVecino=" + emailVecino,
                HttpMethod.GET,
                new HttpEntity<>(cabeceras(tokenVecino)),
                String.class);
        assertThat(vecinoEnTaquillero.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        ResponseEntity<String> taquilleroEnVecino = restTemplate.exchange(
                "/api/vecino/bonos",
                HttpMethod.GET,
                new HttpEntity<>(cabeceras(tokenTaquillero)),
                String.class);
        assertThat(taquilleroEnVecino.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        ResponseEntity<String> sinToken = restTemplate.exchange(
                "/api/vecino/bonos",
                HttpMethod.GET,
                HttpEntity.EMPTY,
                String.class);
        assertThat(sinToken.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void deberia_aplicar_migracion_v3_con_rls_indice_y_checks_de_saldo() {
        Integer migracion = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM flyway_schema_history WHERE version = '3' AND success",
                Integer.class);
        assertThat(migracion).isEqualTo(1);

        Boolean rls = jdbcTemplate.queryForObject(
                "SELECT relrowsecurity FROM pg_class WHERE relname = 'bonos'", Boolean.class);
        assertThat(rls).isTrue();

        Integer indice = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM pg_indexes WHERE tablename = 'bonos' "
                        + "AND indexname = 'bonos_usuario_caducidad_idx'",
                Integer.class);
        assertThat(indice).isEqualTo(1);

        String tokenVecino = tokenVecinoNuevo("bonos-check@demo.es");
        BonoResponse bono = comprarBono(tokenVecino, TipoBono.DIEZ_BANOS);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "UPDATE bonos SET usos_restantes = -1 WHERE id = ?", bono.id()))
                .isInstanceOf(DataAccessException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "UPDATE bonos SET usos_restantes = usos_totales + 1 WHERE id = ?", bono.id()))
                .isInstanceOf(DataAccessException.class);

        Integer restantes = jdbcTemplate.queryForObject(
                "SELECT usos_restantes FROM bonos WHERE id = ?", Integer.class, bono.id());
        assertThat(restantes).isEqualTo(10);
    }

    @Test
    void deberia_permitir_solo_un_consumo_concurrente_del_ultimo_uso() throws Exception {
        String tokenVecino = tokenVecinoNuevo("bonos-concurrencia@demo.es");
        BonoResponse bono = comprarBono(tokenVecino, TipoBono.DIEZ_BANOS);

        bonoService.consumirUsos(bono.id(), bono.usuarioId(), 9);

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
                        bonoService.consumirUsos(bono.id(), bono.usuarioId(), 1);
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
                    OptimisticLockingFailureException.class,
                    SaldoBonoInsuficienteException.class);
        } finally {
            salida.countDown();
            executor.shutdownNow();
        }

        Integer restantes = jdbcTemplate.queryForObject(
                "SELECT usos_restantes FROM bonos WHERE id = ?", Integer.class, bono.id());
        Integer negativos = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM bonos WHERE usos_restantes < 0", Integer.class);
        assertThat(restantes).isZero();
        assertThat(negativos).isZero();
    }

    private BonoResponse comprarBono(String token, TipoBono tipo) {
        ResponseEntity<BonoResponse> compra = restTemplate.exchange(
                "/api/vecino/bonos",
                HttpMethod.POST,
                new HttpEntity<>(new ComprarBonoRequest(tipo), cabeceras(token)),
                BonoResponse.class);
        assertThat(compra.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(compra.getBody()).isNotNull();
        return compra.getBody();
    }

    private String tokenVecinoNuevo(String email) {
        ResponseEntity<AuthResponse> registro = restTemplate.postForEntity(
                "/api/auth/register",
                new RegisterRequest("Vecino Bono", email, PASSWORD_NUEVO),
                AuthResponse.class);
        assertThat(registro.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(registro.getBody()).isNotNull();
        return registro.getBody().token();
    }

    private String tokenTaquillero() {
        ResponseEntity<AuthResponse> login = restTemplate.postForEntity(
                "/api/auth/login",
                new LoginRequest("taquillero@demo.es", PASSWORD_DEMO),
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
