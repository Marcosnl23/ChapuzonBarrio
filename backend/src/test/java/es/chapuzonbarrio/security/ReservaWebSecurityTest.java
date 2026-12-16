package es.chapuzonbarrio.security;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import es.chapuzonbarrio.controller.ReservaController;
import es.chapuzonbarrio.controller.GlobalExceptionHandler;
import es.chapuzonbarrio.filter.JwtAuthenticationFilter;
import es.chapuzonbarrio.model.AsistentesJornadaResponse;
import es.chapuzonbarrio.model.CancelacionReservaResponse;
import es.chapuzonbarrio.model.EstadoReserva;
import es.chapuzonbarrio.model.ModalidadPago;
import es.chapuzonbarrio.model.OrigenReserva;
import es.chapuzonbarrio.model.ReservaResponse;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.model.ValidacionQrResponse;
import es.chapuzonbarrio.service.BonoNoPerteneceAlUsuarioException;
import es.chapuzonbarrio.service.ConflictoReservaException;
import es.chapuzonbarrio.service.QrInvalidoException;
import es.chapuzonbarrio.service.ReservaNoEncontradaException;
import es.chapuzonbarrio.service.ReservaNoPerteneceAlUsuarioException;
import es.chapuzonbarrio.service.ReservaService;
import es.chapuzonbarrio.service.JornadaNoEncontradaException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = ReservaController.class)
@Import({
        SecurityConfig.class,
        JwtAuthenticationFilter.class,
        JwtService.class,
        GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
        "app.jwt.secret=secreto-jwt-chapuzon-barrio-de-al-menos-32-bytes",
        "app.jwt.expiration-seconds=10800"
})
class ReservaWebSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private ReservaService reservaService;

    @Test
    void deberia_responder_401_sin_token_en_los_endpoints_de_reservas() throws Exception {
        mockMvc.perform(post("/api/vecino/reservas")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":2}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/vecino/reservas"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/taquillero/accesos/validar")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tokenQr\":\"token\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deberia_responder_403_en_acceso_cruzado_de_roles() throws Exception {
        mockMvc.perform(post("/api/taquillero/ventas")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":2}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/taquillero/accesos/validar")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tokenQr\":\"token\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_responder_201_al_reservar_como_vecino() throws Exception {
        when(reservaService.reservarVecino(eq("vecino@demo.es"), any()))
                .thenReturn(respuestaReserva(1L));

        mockMvc.perform(post("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":2,\"bonoId\":3}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.modalidadPago").value("BONO"))
                .andExpect(jsonPath("$.tokenQr").value("token-qr"));
    }

    @Test
    void deberia_responder_200_al_listar_reservas_del_vecino() throws Exception {
        when(reservaService.listarVecino("vecino@demo.es"))
                .thenReturn(List.of(respuestaReserva(1L)));

        mockMvc.perform(get("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + token(Rol.VECINO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].estado").value("ACTIVA"));
    }

    @Test
    void deberia_responder_200_al_cancelar_la_reserva_propia() throws Exception {
        when(reservaService.cancelarVecino("vecino@demo.es", 1L))
                .thenReturn(new CancelacionReservaResponse(
                        1L, EstadoReserva.CANCELADA, true));

        mockMvc.perform(post("/api/vecino/reservas/1/cancelar")
                        .header("Authorization", "Bearer " + token(Rol.VECINO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("CANCELADA"))
                .andExpect(jsonPath("$.reembolsado").value(true));
    }

    @Test
    void deberia_responder_201_al_vender_en_taquilla() throws Exception {
        when(reservaService.venderTaquilla(any()))
                .thenReturn(new ReservaResponse(
                        2L, 1L, null, null, OrigenReserva.TAQUILLA,
                        ModalidadPago.PAGADO_TAQUILLA, 2, EstadoReserva.ACTIVA,
                        "token-venta", Instant.parse("2026-07-15T09:00:00Z"), 600));

        mockMvc.perform(post("/api/taquillero/ventas")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":2}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.origen").value("TAQUILLA"))
                .andExpect(jsonPath("$.tokenQr").value("token-venta"))
                .andExpect(jsonPath("$.importeCentimos").value(600));
    }

    @Test
    void deberia_responder_200_al_validar_un_qr_como_taquillero() throws Exception {
        when(reservaService.validarAcceso(any()))
                .thenReturn(new ValidacionQrResponse(
                        1L, 1L, 2, EstadoReserva.VALIDADA,
                        Instant.parse("2026-07-15T09:00:00Z")));

        mockMvc.perform(post("/api/taquillero/accesos/validar")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tokenQr\":\"token-qr\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("VALIDADA"));
    }

    @Test
    void deberia_responder_400_con_plazas_fuera_de_rango_o_payload_invalido() throws Exception {
        String token = token(Rol.VECINO);

        mockMvc.perform(post("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":0}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":5}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"plazas\":2}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/taquillero/ventas")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":5}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{no-es-json"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_400_ante_un_qr_invalido() throws Exception {
        when(reservaService.validarAcceso(any()))
                .thenThrow(new QrInvalidoException("La firma del token QR no es vÃ¡lida"));

        mockMvc.perform(post("/api/taquillero/accesos/validar")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tokenQr\":\"alterado\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("La firma del token QR no es vÃ¡lida"));
    }

    @Test
    void deberia_responder_403_al_cancelar_una_reserva_ajena() throws Exception {
        when(reservaService.cancelarVecino("vecino@demo.es", 1L))
                .thenThrow(new ReservaNoPerteneceAlUsuarioException(
                        "La reserva no pertenece al usuario autenticado"));

        mockMvc.perform(post("/api/vecino/reservas/1/cancelar")
                        .header("Authorization", "Bearer " + token(Rol.VECINO)))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_responder_403_al_reservar_con_bono_ajeno() throws Exception {
        when(reservaService.reservarVecino(eq("vecino@demo.es"), any()))
                .thenThrow(new BonoNoPerteneceAlUsuarioException(
                        "El bono no pertenece al usuario indicado"));

        mockMvc.perform(post("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":2,\"bonoId\":3}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_responder_404_al_cancelar_o_validar_una_reserva_inexistente() throws Exception {
        when(reservaService.cancelarVecino("vecino@demo.es", 99L))
                .thenThrow(new ReservaNoEncontradaException("La reserva 99 no existe"));
        when(reservaService.validarAcceso(any()))
                .thenThrow(new ReservaNoEncontradaException("La reserva 99 no existe"));

        mockMvc.perform(post("/api/vecino/reservas/99/cancelar")
                        .header("Authorization", "Bearer " + token(Rol.VECINO)))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/taquillero/accesos/validar")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tokenQr\":\"token\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void deberia_responder_409_en_conflictos_de_dominio() throws Exception {
        when(reservaService.reservarVecino(eq("vecino@demo.es"), any()))
                .thenThrow(new ConflictoReservaException(
                        "Ya tienes una reserva activa para esta jornada"));
        when(reservaService.validarAcceso(any()))
                .thenThrow(new ConflictoReservaException(
                        "La reserva ya fue validada o cancelada"));

        mockMvc.perform(post("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":2}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error")
                        .value("Ya tienes una reserva activa para esta jornada"));

        mockMvc.perform(post("/api/taquillero/accesos/validar")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tokenQr\":\"token\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void deberia_responder_409_tecnico_con_mensaje_generico_sin_filtrar_detalle() throws Exception {
        String tokenVecino = token(Rol.VECINO);
        when(reservaService.reservarVecino(eq("vecino@demo.es"), any()))
                .thenThrow(new OptimisticLockingFailureException(
                        "Hibernate internal row version mismatch"))
                .thenThrow(new DataIntegrityViolationException(
                        "constraint reservas_vecino_jornada_activa_uidx violated"));

        mockMvc.perform(post("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + tokenVecino)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":2}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").isNotEmpty())
                .andExpect(jsonPath("$.error").value(not(containsString("Hibernate"))))
                .andExpect(jsonPath("$.error").value(not(containsString("reservas_vecino"))));

        mockMvc.perform(post("/api/vecino/reservas")
                        .header("Authorization", "Bearer " + tokenVecino)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jornadaId\":1,\"plazas\":2}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").isNotEmpty())
                .andExpect(jsonPath("$.error").value(not(containsString("constraint"))));
    }

    @Test
    void deberia_listar_asistentes_de_la_jornada_como_taquillero() throws Exception {
        when(reservaService.listarAsistentesJornada(1L)).thenReturn(
                new AsistentesJornadaResponse(1L, 10, 3, 7, 1, 2, 0, List.of()));

        mockMvc.perform(get("/api/taquillero/jornadas/1/asistentes")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jornadaId").value(1))
                .andExpect(jsonPath("$.aforoMaximo").value(10))
                .andExpect(jsonPath("$.plazasLibres").value(7))
                .andExpect(jsonPath("$.plazasYaValidadas").value(1))
                .andExpect(jsonPath("$.plazasPendientesLlegar").value(2))
                .andExpect(jsonPath("$.plazasVentaTaquilla").value(0));
    }

    @Test
    void deberia_responder_404_si_no_existe_la_jornada_de_asistentes() throws Exception {
        when(reservaService.listarAsistentesJornada(99L))
                .thenThrow(new JornadaNoEncontradaException("La jornada 99 no existe"));

        mockMvc.perform(get("/api/taquillero/jornadas/99/asistentes")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO)))
                .andExpect(status().isNotFound());
    }

    @Test
    void deberia_proteger_el_listado_de_asistentes_por_rol() throws Exception {
        mockMvc.perform(get("/api/taquillero/jornadas/1/asistentes"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/taquillero/jornadas/1/asistentes")
                        .header("Authorization", "Bearer " + token(Rol.VECINO)))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_validar_una_reserva_por_contingencia_como_taquillero() throws Exception {
        when(reservaService.validarContingencia(1L)).thenReturn(new ValidacionQrResponse(
                1L,
                1L,
                2,
                EstadoReserva.VALIDADA,
                Instant.parse("2026-07-15T09:00:00Z"),
                LocalDate.of(2026, 7, 15),
                LocalTime.of(10, 0),
                LocalTime.of(20, 30),
                "vecino@demo.es"));

        mockMvc.perform(post("/api/taquillero/reservas/1/validar-contingencia")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("VALIDADA"))
                .andExpect(jsonPath("$.fecha").value("2026-07-15"))
                .andExpect(jsonPath("$.horaInicio").value("10:00:00"))
                .andExpect(jsonPath("$.horaFin").value("20:30:00"))
                .andExpect(jsonPath("$.franja").doesNotExist())
                .andExpect(jsonPath("$.emailVecino").value("vecino@demo.es"));
    }

    @Test
    void deberia_responder_409_al_validar_por_contingencia_una_reserva_no_activa() throws Exception {
        when(reservaService.validarContingencia(1L))
                .thenThrow(new ConflictoReservaException(
                        "La reserva ya fue validada o cancelada"));

        mockMvc.perform(post("/api/taquillero/reservas/1/validar-contingencia")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("La reserva ya fue validada o cancelada"));
    }

    @Test
    void deberia_responder_404_y_proteger_las_reservas_de_contingencia() throws Exception {
        when(reservaService.validarContingencia(99L))
                .thenThrow(new ReservaNoEncontradaException("La reserva 99 no existe"));

        mockMvc.perform(post("/api/taquillero/reservas/99/validar-contingencia")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO)))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/taquillero/reservas/1/validar-contingencia"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/taquillero/reservas/1/validar-contingencia")
                        .header("Authorization", "Bearer " + token(Rol.VECINO)))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_permitir_exportar_csv_a_taquillero_y_denegar_a_vecino_y_anonimo() throws Exception {
        when(reservaService.exportarAsistentesJornadaCsv(7L))
                .thenReturn(new es.chapuzonbarrio.model.AsistentesCsvExport(
                        java.time.LocalDate.of(2026, 7, 15),
                        "reserva_id,titular,email,plazas,estado,origen,modalidad_pago\r\n"));

        mockMvc.perform(get("/api/taquillero/jornadas/7/asistentes.csv")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO)))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .string("Content-Disposition",
                                "attachment; filename=\"asistentes-jornada-2026-07-15.csv\""))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                        .contentType("text/csv;charset=UTF-8"));

        mockMvc.perform(get("/api/taquillero/jornadas/7/asistentes.csv"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/taquillero/jornadas/7/asistentes.csv")
                        .header("Authorization", "Bearer " + token(Rol.VECINO)))
                .andExpect(status().isForbidden());
    }

    private ReservaResponse respuestaReserva(Long id) {
        return new ReservaResponse(
                id, 1L, 7L, 3L, OrigenReserva.VECINO, ModalidadPago.BONO,
                3, EstadoReserva.ACTIVA, "token-qr",
                Instant.parse("2026-07-15T09:00:00Z"), 0);
    }

    private String token(Rol rol) {
        return jwtService.generarToken(new Usuario(
                "Usuario Prueba",
                rol.name().toLowerCase() + "@demo.es",
                "$2a$10$hash",
                rol));
    }
}

