package es.chapuzonbarrio.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import es.chapuzonbarrio.model.ActualizarEstadoRequest;
import es.chapuzonbarrio.model.AsistentesJornadaResponse;
import es.chapuzonbarrio.model.AuthResponse;
import es.chapuzonbarrio.model.BonoResponse;
import es.chapuzonbarrio.model.CancelacionReservaResponse;
import es.chapuzonbarrio.model.ComprarBonoRequest;
import es.chapuzonbarrio.model.CrearJornadaRequest;
import es.chapuzonbarrio.model.CrearReservaVecinoRequest;
import es.chapuzonbarrio.model.CrearVentaTaquillaRequest;
import es.chapuzonbarrio.model.EstadoJornada;
import es.chapuzonbarrio.model.EstadoReserva;
import es.chapuzonbarrio.model.JornadaResponse;
import es.chapuzonbarrio.model.LoginRequest;
import es.chapuzonbarrio.model.ModalidadPago;
import es.chapuzonbarrio.model.OrigenReserva;
import es.chapuzonbarrio.model.RegisterRequest;
import es.chapuzonbarrio.model.ReservaResponse;
import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.model.ValidacionQrResponse;
import es.chapuzonbarrio.model.ValidarQrRequest;
import es.chapuzonbarrio.service.BonoCaducadoException;
import es.chapuzonbarrio.service.BonoService;
import es.chapuzonbarrio.service.ConflictoAforoJornadaException;
import es.chapuzonbarrio.service.ConflictoReservaException;
import es.chapuzonbarrio.service.ReservaService;
import es.chapuzonbarrio.service.SaldoBonoInsuficienteException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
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
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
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
        "app.jwt.secret=test-secret-de-al-menos-32-bytes-para-reservas-0004",
        "app.jwt.expiration-seconds=10800",
        "app.demo-seed.enabled=true",
        "app.demo-seed.datos-demo=false",
        "app.bonos.validez-dias=90",
        "app.qr.secret=test-secret-qr-de-al-menos-32-bytes-para-reservas-0004"
})
class ReservaIT {

    private static final String PASSWORD_DEMO = "Demo1234!";
    private static final String PASSWORD_NUEVO = "ClaveSegura1!";
    private static final LocalDate HOY = LocalDate.of(2026, 7, 15);

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ReservaService reservaService;

    @Autowired
    private BonoService bonoService;

    @TestConfiguration
    static class RelojFijo {

        @Bean
        @Primary
        Clock clockPruebas() {
            return Clock.fixed(Instant.parse("2026-07-15T09:00:00Z"), ZoneOffset.UTC);
        }
    }

    @Test
    void deberia_aplicar_migracion_v5_con_rls_indices_y_checks_sql() {
        Integer migracion = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM flyway_schema_history WHERE version = '5' AND success",
                Integer.class);
        assertThat(migracion).isEqualTo(1);

        Boolean rls = jdbcTemplate.queryForObject(
                "SELECT relrowsecurity FROM pg_class WHERE relname = 'reservas'", Boolean.class);
        assertThat(rls).isTrue();

        Boolean rlsJornadas = jdbcTemplate.queryForObject(
                "SELECT relrowsecurity FROM pg_class WHERE relname = 'jornadas'", Boolean.class);
        assertThat(rlsJornadas).isTrue();

        for (String indice : List.of(
                "reservas_vecino_jornada_activa_uidx",
                "reservas_jornada_id_idx",
                "reservas_bono_id_idx",
                "reservas_usuario_creado_idx")) {
            Integer existe = jdbcTemplate.queryForObject(
                    "SELECT count(*) FROM pg_indexes WHERE tablename = 'reservas' AND indexname = ?",
                    Integer.class, indice);
            assertThat(existe).as("índice %s", indice).isEqualTo(1);
        }

        String tokenTaquillero = tokenTaquillero();
        Long jornadaId = crearJornada(tokenTaquillero,
                LocalDate.of(2026, 7, 20), 10).id();

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO reservas (jornada_id, origen, modalidad_pago, plazas, importe_centimos) "
                        + "VALUES (?, 'TAQUILLA', 'PAGADO_TAQUILLA', 0, 0)", jornadaId))
                .isInstanceOf(DataAccessException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO reservas (jornada_id, origen, modalidad_pago, plazas, importe_centimos) "
                        + "VALUES (?, 'TAQUILLA', 'PAGADO_TAQUILLA', 5, 1500)", jornadaId))
                .isInstanceOf(DataAccessException.class);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO reservas (jornada_id, origen, modalidad_pago, plazas, importe_centimos) "
                        + "VALUES (?, 'VECINO', 'PAGADO_TAQUILLA', 2, 600)", jornadaId))
                .isInstanceOf(DataAccessException.class);

        AuthResponse vecino = registrarVecino("reservas-checks@demo.es");
        Long usuarioId = vecino.usuario().id();

        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO reservas (jornada_id, usuario_id, origen, modalidad_pago, plazas, importe_centimos) "
                        + "VALUES (?, ?, 'VECINO', 'BONO', 2, 0)", jornadaId, usuarioId))
                .isInstanceOf(DataAccessException.class);

        jdbcTemplate.update(
                "INSERT INTO reservas (jornada_id, usuario_id, origen, modalidad_pago, plazas, importe_centimos) "
                        + "VALUES (?, ?, 'VECINO', 'PAGADO_TAQUILLA', 2, 600)", jornadaId, usuarioId);
        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO reservas (jornada_id, usuario_id, origen, modalidad_pago, plazas, importe_centimos) "
                        + "VALUES (?, ?, 'VECINO', 'PAGADO_TAQUILLA', 1, 300)", jornadaId, usuarioId))
                .isInstanceOf(DataAccessException.class);
    }

    @Test
    void deberia_hacer_rollback_atomico_de_la_ocupacion_si_falla_el_bono() {
        String tokenTaquillero = tokenTaquillero();
        JornadaResponse jornada = crearJornada(tokenTaquillero,
                LocalDate.of(2026, 7, 21), 10);
        String email = "reservas-rollback@demo.es";
        AuthResponse vecino = registrarVecino(email);

        BonoResponse bono = comprarBono(vecino.token(), TipoBono.DIEZ_BANOS);
        bonoService.consumirUsos(bono.id(), vecino.usuario().id(), 9);

        assertThatThrownBy(() -> reservaService.reservarVecino(
                email, new CrearReservaVecinoRequest(jornada.id(), 3, bono.id())))
                .isInstanceOf(SaldoBonoInsuficienteException.class);

        assertThat(plazasOcupadas(jornada.id())).isZero();
        assertThat(usosRestantes(bono.id())).isEqualTo(1);
        assertThat(contarReservas(jornada.id())).isZero();

        BonoResponse caducado = comprarBono(vecino.token(), TipoBono.DIEZ_BANOS);
        jdbcTemplate.update(
                "UPDATE bonos SET fecha_compra = ?, fecha_caducidad = ? WHERE id = ?",
                HOY.minusDays(91), HOY.minusDays(1), caducado.id());

        assertThatThrownBy(() -> reservaService.reservarVecino(
                email, new CrearReservaVecinoRequest(jornada.id(), 1, caducado.id())))
                .isInstanceOf(BonoCaducadoException.class);

        assertThat(plazasOcupadas(jornada.id())).isZero();
        assertThat(contarReservas(jornada.id())).isZero();
    }

    @Test
    void deberia_completar_flujo_http_de_reserva_venta_validacion_y_cancelacion() {
        String tokenTaquillero = tokenTaquillero();
        JornadaResponse jornadaHoy = crearJornada(tokenTaquillero, HOY, 50);
        JornadaResponse jornadaSiguiente = crearJornada(
                tokenTaquillero, HOY.plusDays(1), 50);

        String email = "reservas-flujo@demo.es";
        AuthResponse vecino = registrarVecino(email);
        BonoResponse bono = comprarBono(vecino.token(), TipoBono.DIEZ_BANOS);

        ReservaResponse reserva = reservar(vecino.token(),
                new CrearReservaVecinoRequest(jornadaHoy.id(), 3, bono.id()));
        assertThat(reserva.estado()).isEqualTo(EstadoReserva.ACTIVA);
        assertThat(reserva.modalidadPago()).isEqualTo(ModalidadPago.BONO);
        assertThat(reserva.plazas()).isEqualTo(3);
        assertThat(reserva.tokenQr()).isNotBlank();
        assertThat(reserva.jornadaId()).isEqualTo(jornadaHoy.id());

        ResponseEntity<String> segunda = restTemplate.exchange(
                "/api/vecino/reservas", HttpMethod.POST,
                new HttpEntity<>(new CrearReservaVecinoRequest(jornadaHoy.id(), 1, null),
                        cabeceras(vecino.token())),
                String.class);
        assertThat(segunda.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        ResponseEntity<ReservaResponse[]> historial = restTemplate.exchange(
                "/api/vecino/reservas", HttpMethod.GET,
                new HttpEntity<>(cabeceras(vecino.token())), ReservaResponse[].class);
        assertThat(historial.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(historial.getBody()).hasSize(1);
        assertThat(historial.getBody()[0].tokenQr()).isEqualTo(reserva.tokenQr());

        ResponseEntity<ReservaResponse> venta = restTemplate.exchange(
                "/api/taquillero/ventas", HttpMethod.POST,
                new HttpEntity<>(new CrearVentaTaquillaRequest(jornadaHoy.id(), 2),
                        cabeceras(tokenTaquillero)),
                ReservaResponse.class);
        assertThat(venta.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(venta.getBody()).isNotNull();
        assertThat(venta.getBody().origen()).isEqualTo(OrigenReserva.TAQUILLA);
        assertThat(venta.getBody().usuarioId()).isNull();

        assertThat(validar(tokenTaquillero, reserva.tokenQr()).getStatusCode())
                .isEqualTo(HttpStatus.OK);
        assertThat(validar(tokenTaquillero, reserva.tokenQr()).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        assertThat(validar(tokenTaquillero, venta.getBody().tokenQr()).getStatusCode())
                .isEqualTo(HttpStatus.OK);

        ResponseEntity<String> cancelarValidada = restTemplate.exchange(
                "/api/vecino/reservas/" + reserva.id() + "/cancelar", HttpMethod.POST,
                new HttpEntity<>(cabeceras(vecino.token())), String.class);
        assertThat(cancelarValidada.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        ReservaResponse conReembolso = reservar(vecino.token(),
                new CrearReservaVecinoRequest(jornadaSiguiente.id(), 3, bono.id()));
        CancelacionReservaResponse cancelacion = cancelar(
                vecino.token(), conReembolso.id());
        assertThat(cancelacion.reembolsado()).isTrue();
        assertThat(cancelacion.estado()).isEqualTo(EstadoReserva.CANCELADA);
        assertThat(plazasOcupadas(jornadaSiguiente.id())).isZero();
        assertThat(usosRestantes(bono.id())).isEqualTo(7);

        ReservaResponse sinReembolso = reservar(vecino.token(),
                new CrearReservaVecinoRequest(jornadaHoy.id(), 2, bono.id()));
        assertThat(usosRestantes(bono.id())).isEqualTo(5);
        Integer plazasAntes = plazasOcupadas(jornadaHoy.id());
        CancelacionReservaResponse cancelacionTardia = cancelar(
                vecino.token(), sinReembolso.id());
        assertThat(cancelacionTardia.reembolsado()).isFalse();
        assertThat(plazasOcupadas(jornadaHoy.id())).isEqualTo(plazasAntes);
        assertThat(usosRestantes(bono.id())).isEqualTo(5);
    }

    @Test
    void deberia_cerrar_jornada_manteniendo_validas_las_reservas_existentes() {
        String tokenTaquillero = tokenTaquillero();
        JornadaResponse jornada = crearJornadaHoyLimpia(
                tokenTaquillero, 20, LocalTime.of(12, 0), LocalTime.of(20, 30));

        AuthResponse primero = registrarVecino("reservas-cierre-1@demo.es");
        AuthResponse segundo = registrarVecino("reservas-cierre-2@demo.es");
        ReservaResponse reservaPrimero = reservar(primero.token(),
                new CrearReservaVecinoRequest(jornada.id(), 2, null));
        ReservaResponse reservaSegundo = reservar(segundo.token(),
                new CrearReservaVecinoRequest(jornada.id(), 1, null));

        ResponseEntity<JornadaResponse> cerrada = restTemplate.exchange(
                "/api/taquillero/jornadas/" + jornada.id() + "/estado", HttpMethod.PATCH,
                new HttpEntity<>(new ActualizarEstadoRequest(EstadoJornada.CERRADO),
                        cabeceras(tokenTaquillero)),
                JornadaResponse.class);
        assertThat(cerrada.getStatusCode()).isEqualTo(HttpStatus.OK);

        ResponseEntity<String> nuevaReserva = restTemplate.exchange(
                "/api/vecino/reservas", HttpMethod.POST,
                new HttpEntity<>(new CrearReservaVecinoRequest(jornada.id(), 1, null),
                        cabeceras(primero.token())),
                String.class);
        assertThat(nuevaReserva.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        ResponseEntity<String> nuevaVenta = restTemplate.exchange(
                "/api/taquillero/ventas", HttpMethod.POST,
                new HttpEntity<>(new CrearVentaTaquillaRequest(jornada.id(), 1),
                        cabeceras(tokenTaquillero)),
                String.class);
        assertThat(nuevaVenta.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        assertThat(validar(tokenTaquillero, reservaPrimero.tokenQr()).getStatusCode())
                .isEqualTo(HttpStatus.OK);

        CancelacionReservaResponse cancelacion = cancelar(
                segundo.token(), reservaSegundo.id());
        assertThat(cancelacion.estado()).isEqualTo(EstadoReserva.CANCELADA);
        assertThat(cancelacion.reembolsado()).isTrue();
    }

    @Test
    void deberia_permitir_solo_una_reserva_concurrente_de_la_ultima_plaza() throws Exception {
        JornadaResponse jornada = crearJornada(tokenTaquillero(),
                LocalDate.of(2026, 7, 24), 1);
        String emailPrimero = "reservas-concurrencia-1@demo.es";
        String emailSegundo = "reservas-concurrencia-2@demo.es";
        registrarVecino(emailPrimero);
        registrarVecino(emailSegundo);

        List<Throwable> fallos = ejecutarEnParalelo(
                () -> reservaService.reservarVecino(
                        emailPrimero, new CrearReservaVecinoRequest(jornada.id(), 1, null)),
                () -> reservaService.reservarVecino(
                        emailSegundo, new CrearReservaVecinoRequest(jornada.id(), 1, null)));

        assertThat(fallos).hasSize(1);
        assertThat(fallos.get(0)).isInstanceOfAny(
                ConflictoAforoJornadaException.class,
                OptimisticLockingFailureException.class);
        assertThat(plazasOcupadas(jornada.id())).isEqualTo(1);
        assertThat(contarReservas(jornada.id())).isEqualTo(1);
    }

    @Test
    void deberia_permitir_solo_una_validacion_concurrente_del_mismo_token_qr() throws Exception {
        JornadaResponse jornada = crearJornadaHoyLimpia(tokenTaquillero(), 10, null, null);
        AuthResponse vecino = registrarVecino("reservas-doble-escaneo@demo.es");
        ReservaResponse reserva = reservar(vecino.token(),
                new CrearReservaVecinoRequest(jornada.id(), 2, null));
        String tokenQr = reserva.tokenQr();

        List<Throwable> fallos = ejecutarEnParalelo(
                () -> reservaService.validarAcceso(new ValidarQrRequest(tokenQr)),
                () -> reservaService.validarAcceso(new ValidarQrRequest(tokenQr)));

        assertThat(fallos).hasSize(1);
        assertThat(fallos.get(0)).isInstanceOfAny(
                ConflictoReservaException.class,
                OptimisticLockingFailureException.class,
                DataAccessException.class);

        String estado = jdbcTemplate.queryForObject(
                "SELECT estado FROM reservas WHERE id = ?", String.class, reserva.id());
        Boolean validada = jdbcTemplate.queryForObject(
                "SELECT validada_en IS NOT NULL FROM reservas WHERE id = ?",
                Boolean.class, reserva.id());
        assertThat(estado).isEqualTo("VALIDADA");
        assertThat(validada).isTrue();
    }

    @Test
    void deberia_rechazar_reserva_y_venta_en_una_jornada_ya_finalizada() {
        String tokenTaquillero = tokenTaquillero();
        JornadaResponse pasada = crearJornada(tokenTaquillero,
                HOY.minusDays(1), 10);
        AuthResponse vecino = registrarVecino("reservas-pasado@demo.es");

        ResponseEntity<String> reserva = restTemplate.exchange(
                "/api/vecino/reservas", HttpMethod.POST,
                new HttpEntity<>(new CrearReservaVecinoRequest(pasada.id(), 2, null),
                        cabeceras(vecino.token())),
                String.class);
        assertThat(reserva.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        ResponseEntity<String> venta = restTemplate.exchange(
                "/api/taquillero/ventas", HttpMethod.POST,
                new HttpEntity<>(new CrearVentaTaquillaRequest(pasada.id(), 2),
                        cabeceras(tokenTaquillero)),
                String.class);
        assertThat(venta.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        assertThat(plazasOcupadas(pasada.id())).isZero();
        assertThat(contarReservas(pasada.id())).isZero();
    }

    @Test
    void deberia_listar_asistentes_y_validar_por_contingencia_en_puerta() {
        String tokenTaquillero = tokenTaquillero();
        JornadaResponse jornada = crearJornadaHoyLimpia(tokenTaquillero, 20, null, null);

        AuthResponse activo = registrarVecino("reservas-asistentes-activo@demo.es");
        AuthResponse validado = registrarVecino("reservas-asistentes-validado@demo.es");
        ReservaResponse reservaActiva = reservar(activo.token(),
                new CrearReservaVecinoRequest(jornada.id(), 2, null));
        ReservaResponse reservaValidada = reservar(validado.token(),
                new CrearReservaVecinoRequest(jornada.id(), 1, null));
        ReservaResponse ventaTaquilla = restTemplate.exchange(
                "/api/taquillero/ventas", HttpMethod.POST,
                new HttpEntity<>(new CrearVentaTaquillaRequest(jornada.id(), 3),
                        cabeceras(tokenTaquillero)),
                ReservaResponse.class).getBody();
        assertThat(ventaTaquilla).isNotNull();

        ResponseEntity<ValidacionQrResponse> validacion = restTemplate.exchange(
                "/api/taquillero/reservas/" + reservaValidada.id() + "/validar-contingencia",
                HttpMethod.POST,
                new HttpEntity<>(cabeceras(tokenTaquillero)),
                ValidacionQrResponse.class);
        assertThat(validacion.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(validacion.getBody()).isNotNull();
        assertThat(validacion.getBody().estado()).isEqualTo(EstadoReserva.VALIDADA);
        assertThat(validacion.getBody().fecha()).isEqualTo(jornada.fecha());
        assertThat(validacion.getBody().horaInicio()).isEqualTo(jornada.horaInicio());
        assertThat(validacion.getBody().horaFin()).isEqualTo(jornada.horaFin());
        assertThat(validacion.getBody().emailVecino()).isEqualTo(validado.usuario().email());

        ResponseEntity<String> segunda = restTemplate.exchange(
                "/api/taquillero/reservas/" + reservaValidada.id() + "/validar-contingencia",
                HttpMethod.POST,
                new HttpEntity<>(cabeceras(tokenTaquillero)),
                String.class);
        assertThat(segunda.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        ResponseEntity<AsistentesJornadaResponse> asistentes = restTemplate.exchange(
                "/api/taquillero/jornadas/" + jornada.id() + "/asistentes", HttpMethod.GET,
                new HttpEntity<>(cabeceras(tokenTaquillero)),
                AsistentesJornadaResponse.class);
        assertThat(asistentes.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(asistentes.getBody()).isNotNull();
        assertThat(asistentes.getBody().plazasYaValidadas()).isEqualTo(1);
        assertThat(asistentes.getBody().plazasPendientesLlegar()).isEqualTo(5);
        assertThat(asistentes.getBody().plazasVentaTaquilla()).isEqualTo(3);
        assertThat(asistentes.getBody().reservas()).hasSize(3);

        var filaTaquilla = asistentes.getBody().reservas().get(0);
        assertThat(filaTaquilla.reservaId()).isEqualTo(ventaTaquilla.id());
        assertThat(filaTaquilla.estado()).isEqualTo(EstadoReserva.ACTIVA);
        assertThat(filaTaquilla.origen()).isEqualTo(OrigenReserva.TAQUILLA);
        assertThat(filaTaquilla.emailVecino()).isNull();
        assertThat(filaTaquilla.nombreVecino()).isNull();

        var filaVecinoActivo = asistentes.getBody().reservas().get(1);
        assertThat(filaVecinoActivo.reservaId()).isEqualTo(reservaActiva.id());
        assertThat(filaVecinoActivo.estado()).isEqualTo(EstadoReserva.ACTIVA);
        assertThat(filaVecinoActivo.origen()).isEqualTo(OrigenReserva.VECINO);
        assertThat(filaVecinoActivo.emailVecino()).isEqualTo(activo.usuario().email());
        assertThat(filaVecinoActivo.nombreVecino()).isNotBlank();

        var filaVecinoValidado = asistentes.getBody().reservas().get(2);
        assertThat(filaVecinoValidado.reservaId()).isEqualTo(reservaValidada.id());
        assertThat(filaVecinoValidado.estado()).isEqualTo(EstadoReserva.VALIDADA);
        assertThat(filaVecinoValidado.origen()).isEqualTo(OrigenReserva.VECINO);
        assertThat(filaVecinoValidado.emailVecino()).isEqualTo(validado.usuario().email());
    }

    @Test
    void deberia_seleccionar_automaticamente_el_bono_que_caduca_antes() {
        JornadaResponse jornada = crearJornada(tokenTaquillero(),
                LocalDate.of(2026, 7, 27), 10);
        AuthResponse vecino = registrarVecino("reservas-fefo@demo.es");
        BonoResponse caducaPronto = comprarBono(vecino.token(), TipoBono.DIEZ_BANOS);
        BonoResponse caducaTarde = comprarBono(vecino.token(), TipoBono.DIEZ_BANOS);
        jdbcTemplate.update(
                "UPDATE bonos SET fecha_caducidad = ?, usos_restantes = ? WHERE id = ?",
                HOY.plusDays(5), 4, caducaPronto.id());
        jdbcTemplate.update(
                "UPDATE bonos SET fecha_caducidad = ?, usos_restantes = ? WHERE id = ?",
                HOY.plusDays(80), 10, caducaTarde.id());

        ReservaResponse reserva = reservar(vecino.token(),
                new CrearReservaVecinoRequest(jornada.id(), 2, null, true));

        assertThat(reserva.modalidadPago()).isEqualTo(ModalidadPago.BONO);
        assertThat(reserva.bonoId()).isEqualTo(caducaPronto.id());
        assertThat(usosRestantes(caducaPronto.id())).isEqualTo(2);
        assertThat(usosRestantes(caducaTarde.id())).isEqualTo(10);
    }

    @Test
    void deberia_completar_ambas_reservas_concurrentes_cuando_queda_cupo() throws Exception {
        JornadaResponse jornada = crearJornada(tokenTaquillero(),
                LocalDate.of(2026, 7, 28), 20);
        String emailPrimero = "reservas-cupo-1@demo.es";
        String emailSegundo = "reservas-cupo-2@demo.es";
        registrarVecino(emailPrimero);
        registrarVecino(emailSegundo);

        List<Throwable> fallos = ejecutarEnParalelo(
                () -> reservaService.reservarVecino(
                        emailPrimero, new CrearReservaVecinoRequest(jornada.id(), 2, null)),
                () -> reservaService.reservarVecino(
                        emailSegundo, new CrearReservaVecinoRequest(jornada.id(), 2, null)));

        assertThat(fallos).isEmpty();
        assertThat(plazasOcupadas(jornada.id())).isEqualTo(4);
        assertThat(contarReservas(jornada.id())).isEqualTo(2);
    }

    private List<Throwable> ejecutarEnParalelo(Runnable primera, Runnable segunda)
            throws Exception {
        int hilos = 2;
        ExecutorService executor = Executors.newFixedThreadPool(hilos);
        CountDownLatch listos = new CountDownLatch(hilos);
        CountDownLatch salida = new CountDownLatch(1);
        List<Future<Throwable>> resultados = new ArrayList<>();

        List<Runnable> tareas = List.of(primera, segunda);
        try {
            for (Runnable tarea : tareas) {
                resultados.add(executor.submit(() -> {
                    listos.countDown();
                    salida.await();
                    try {
                        tarea.run();
                        return null;
                    } catch (Throwable fallo) {
                        return fallo;
                    }
                }));
            }
            assertThat(listos.await(10, TimeUnit.SECONDS)).isTrue();
            salida.countDown();

            List<Throwable> fallos = new ArrayList<>();
            for (Future<Throwable> resultado : resultados) {
                Throwable fallo = resultado.get(20, TimeUnit.SECONDS);
                if (fallo != null) {
                    fallos.add(fallo);
                }
            }
            return fallos;
        } finally {
            salida.countDown();
            executor.shutdownNow();
        }
    }

    private ReservaResponse reservar(String token, CrearReservaVecinoRequest request) {
        ResponseEntity<ReservaResponse> respuesta = restTemplate.exchange(
                "/api/vecino/reservas", HttpMethod.POST,
                new HttpEntity<>(request, cabeceras(token)), ReservaResponse.class);
        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(respuesta.getBody()).isNotNull();
        return respuesta.getBody();
    }

    private CancelacionReservaResponse cancelar(String token, Long reservaId) {
        ResponseEntity<CancelacionReservaResponse> respuesta = restTemplate.exchange(
                "/api/vecino/reservas/" + reservaId + "/cancelar", HttpMethod.POST,
                new HttpEntity<>(cabeceras(token)), CancelacionReservaResponse.class);
        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(respuesta.getBody()).isNotNull();
        return respuesta.getBody();
    }

    private ResponseEntity<String> validar(String tokenTaquillero, String tokenQr) {
        return restTemplate.exchange(
                "/api/taquillero/accesos/validar", HttpMethod.POST,
                new HttpEntity<>(new ValidarQrRequest(tokenQr), cabeceras(tokenTaquillero)),
                String.class);
    }

    private JornadaResponse crearJornada(String token, LocalDate fecha, int aforo) {
        return crearJornada(token, fecha, aforo, null, null);
    }

    private JornadaResponse crearJornadaHoyLimpia(
            String token, int aforo, LocalTime horaInicio, LocalTime horaFin) {
        jdbcTemplate.update(
                "DELETE FROM reservas WHERE jornada_id IN (SELECT id FROM jornadas WHERE fecha = ?)",
                HOY);
        jdbcTemplate.update("DELETE FROM jornadas WHERE fecha = ?", HOY);
        return crearJornada(token, HOY, aforo, horaInicio, horaFin);
    }

    private JornadaResponse crearJornada(
            String token, LocalDate fecha, int aforo, LocalTime horaInicio, LocalTime horaFin) {
        ResponseEntity<JornadaResponse> respuesta = restTemplate.exchange(
                "/api/taquillero/jornadas", HttpMethod.POST,
                new HttpEntity<>(new CrearJornadaRequest(fecha, aforo, horaInicio, horaFin),
                        cabeceras(token)),
                JornadaResponse.class);
        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(respuesta.getBody()).isNotNull();
        return respuesta.getBody();
    }

    private BonoResponse comprarBono(String token, TipoBono tipo) {
        ResponseEntity<BonoResponse> respuesta = restTemplate.exchange(
                "/api/vecino/bonos", HttpMethod.POST,
                new HttpEntity<>(new ComprarBonoRequest(tipo), cabeceras(token)),
                BonoResponse.class);
        assertThat(respuesta.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(respuesta.getBody()).isNotNull();
        return respuesta.getBody();
    }

    private AuthResponse registrarVecino(String email) {
        ResponseEntity<AuthResponse> registro = restTemplate.postForEntity(
                "/api/auth/register",
                new RegisterRequest("Vecino Reserva", email, PASSWORD_NUEVO),
                AuthResponse.class);
        assertThat(registro.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(registro.getBody()).isNotNull();
        return registro.getBody();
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

    private Integer plazasOcupadas(Long jornadaId) {
        return jdbcTemplate.queryForObject(
                "SELECT plazas_ocupadas FROM jornadas WHERE id = ?", Integer.class, jornadaId);
    }

    private Integer usosRestantes(Long bonoId) {
        return jdbcTemplate.queryForObject(
                "SELECT usos_restantes FROM bonos WHERE id = ?", Integer.class, bonoId);
    }

    private Integer contarReservas(Long jornadaId) {
        return jdbcTemplate.queryForObject(
                "SELECT count(*) FROM reservas WHERE jornada_id = ? AND estado = 'ACTIVA'",
                Integer.class, jornadaId);
    }

    private HttpHeaders cabeceras(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        headers.setContentType(MediaType.APPLICATION_JSON);
        return headers;
    }
}
