package es.chapuzonbarrio.security;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import es.chapuzonbarrio.controller.GlobalExceptionHandler;
import es.chapuzonbarrio.controller.JornadaController;
import es.chapuzonbarrio.filter.JwtAuthenticationFilter;
import es.chapuzonbarrio.model.CrearJornadaRequest;
import es.chapuzonbarrio.model.CrearJornadasLoteRequest;
import es.chapuzonbarrio.model.EstadoJornada;
import es.chapuzonbarrio.model.JornadaResponse;
import es.chapuzonbarrio.model.JornadasLoteResponse;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.service.ConflictoAforoJornadaException;
import es.chapuzonbarrio.service.HorarioJornadaInvalidoException;
import es.chapuzonbarrio.service.JornadaDuplicadaException;
import es.chapuzonbarrio.service.JornadaNoEncontradaException;
import es.chapuzonbarrio.service.JornadaService;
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
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = JornadaController.class)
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
class JornadaWebSecurityTest {

    private static final LocalDate FECHA = LocalDate.of(2026, 7, 15);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private JornadaService jornadaService;

    @Test
    void deberia_permitir_get_publico_de_jornadas_por_fecha() throws Exception {
        when(jornadaService.listarPorFecha(FECHA)).thenReturn(List.of(new JornadaResponse(
                1L, FECHA, LocalTime.of(10, 0), LocalTime.of(20, 30),
                100, 40, 60, EstadoJornada.ABIERTO, 300)));

        mockMvc.perform(get("/api/jornadas").param("fecha", "2026-07-15"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].horaInicio").value("10:00:00"))
                .andExpect(jsonPath("$[0].horaFin").value("20:30:00"))
                .andExpect(jsonPath("$[0].plazasLibres").value(60))
                .andExpect(jsonPath("$[0].estado").value("ABIERTO"))
                .andExpect(jsonPath("$[0].franja").doesNotExist());
    }

    @Test
    void deberia_permitir_get_publico_de_jornadas_por_rango() throws Exception {
        when(jornadaService.listarPorRango(FECHA, FECHA.plusDays(6))).thenReturn(List.of(
                new JornadaResponse(
                        1L, FECHA, LocalTime.of(10, 0), LocalTime.of(20, 30),
                        100, 40, 60, EstadoJornada.ABIERTO, 300),
                new JornadaResponse(
                        2L, FECHA.plusDays(1), LocalTime.of(10, 0), LocalTime.of(20, 30),
                        100, 0, 100, EstadoJornada.ABIERTO, 300)));

        mockMvc.perform(get("/api/jornadas")
                        .param("fechaDesde", "2026-07-15")
                        .param("fechaHasta", "2026-07-21"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[1].id").value(2));
    }

    @Test
    void deberia_responder_400_en_get_publico_sin_parametros_o_combinacion_invalida()
            throws Exception {
        mockMvc.perform(get("/api/jornadas"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/jornadas").param("fechaDesde", "2026-07-15"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/jornadas")
                        .param("fecha", "2026-07-15")
                        .param("fechaDesde", "2026-07-15")
                        .param("fechaHasta", "2026-07-21"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_400_en_get_publico_con_fecha_invalida() throws Exception {
        mockMvc.perform(get("/api/jornadas").param("fecha", "15-07-2026"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_400_cuando_el_servicio_rechaza_el_rango() throws Exception {
        when(jornadaService.listarPorRango(FECHA, FECHA.plusDays(40)))
                .thenThrow(new IllegalArgumentException("El rango de fechas supera 31 dÃ­as"));

        mockMvc.perform(get("/api/jornadas")
                        .param("fechaDesde", "2026-07-15")
                        .param("fechaHasta", "2026-08-24"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_permitir_get_publico_de_una_jornada_por_id() throws Exception {
        when(jornadaService.obtenerPorId(1L)).thenReturn(new JornadaResponse(
                1L, FECHA, LocalTime.of(10, 0), LocalTime.of(20, 30),
                100, 40, 60, EstadoJornada.ABIERTO, 300));

        mockMvc.perform(get("/api/jornadas/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.fecha").value("2026-07-15"))
                .andExpect(jsonPath("$.plazasLibres").value(60));
    }

    @Test
    void deberia_responder_404_al_consultar_una_jornada_inexistente() throws Exception {
        when(jornadaService.obtenerPorId(99L))
                .thenThrow(new JornadaNoEncontradaException("La jornada 99 no existe"));

        mockMvc.perform(get("/api/jornadas/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("La jornada 99 no existe"));
    }

    @Test
    void deberia_responder_401_y_403_al_crear_jornada() throws Exception {
        mockMvc.perform(post("/api/taquillero/jornadas")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCreacion()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/taquillero/jornadas")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCreacion()))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_responder_201_al_crear_jornada_con_rol_taquillero() throws Exception {
        when(jornadaService.crear(any(CrearJornadaRequest.class))).thenReturn(new JornadaResponse(
                1L, FECHA, LocalTime.of(10, 0), LocalTime.of(20, 30),
                100, 0, 100, EstadoJornada.ABIERTO, 300));

        mockMvc.perform(post("/api/taquillero/jornadas")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCreacion()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.horaInicio").value("10:00:00"))
                .andExpect(jsonPath("$.horaFin").value("20:30:00"))
                .andExpect(jsonPath("$.plazasLibres").value(100))
                .andExpect(jsonPath("$.estado").value("ABIERTO"));
    }

    @Test
    void deberia_responder_400_al_crear_jornada_con_datos_invalidos() throws Exception {
        String token = token(Rol.TAQUILLERO);

        mockMvc.perform(post("/api/taquillero/jornadas")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fecha":"2026-07-15","aforoMaximo":0}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/taquillero/jornadas")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":100}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_400_al_crear_jornada_con_horario_invalido() throws Exception {
        when(jornadaService.crear(any(CrearJornadaRequest.class)))
                .thenThrow(new HorarioJornadaInvalidoException("Horario invÃ¡lido"));

        mockMvc.perform(post("/api/taquillero/jornadas")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fecha":"2026-07-15","aforoMaximo":100,
                                 "horaInicio":"14:00","horaFin":"13:00"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_409_al_crear_jornada_duplicada() throws Exception {
        when(jornadaService.crear(any(CrearJornadaRequest.class)))
                .thenThrow(new JornadaDuplicadaException("Jornada duplicada"));

        mockMvc.perform(post("/api/taquillero/jornadas")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCreacion()))
                .andExpect(status().isConflict());
    }

    @Test
    void deberia_responder_200_al_actualizar_aforo() throws Exception {
        when(jornadaService.actualizarAforo(eq(1L), eq(120))).thenReturn(new JornadaResponse(
                1L, FECHA, LocalTime.of(10, 0), LocalTime.of(20, 30),
                120, 40, 80, EstadoJornada.ABIERTO, 300));

        mockMvc.perform(patch("/api/taquillero/jornadas/1/aforo")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":120}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.aforoMaximo").value(120))
                .andExpect(jsonPath("$.plazasLibres").value(80));
    }

    @Test
    void deberia_responder_404_al_actualizar_aforo_de_jornada_inexistente() throws Exception {
        when(jornadaService.actualizarAforo(eq(99L), anyInt()))
                .thenThrow(new JornadaNoEncontradaException("Jornada no encontrada"));

        mockMvc.perform(patch("/api/taquillero/jornadas/99/aforo")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":120}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void deberia_responder_409_al_actualizar_aforo_inferior_a_plazas_ocupadas() throws Exception {
        when(jornadaService.actualizarAforo(1L, 35))
                .thenThrow(new ConflictoAforoJornadaException("Aforo insuficiente"));

        mockMvc.perform(patch("/api/taquillero/jornadas/1/aforo")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":35}
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void deberia_responder_409_con_mensaje_generico_ante_colision_optimista_o_integridad()
            throws Exception {
        String token = token(Rol.TAQUILLERO);
        when(jornadaService.actualizarAforo(1L, 35))
                .thenThrow(new OptimisticLockingFailureException(
                        "Hibernate internal row version mismatch"))
                .thenThrow(new DataIntegrityViolationException(
                        "constraint jornadas_plazas_ocupadas_check violated"));

        mockMvc.perform(patch("/api/taquillero/jornadas/1/aforo")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":35}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").isNotEmpty())
                .andExpect(jsonPath("$.error").value(not(containsString("Hibernate"))));

        mockMvc.perform(patch("/api/taquillero/jornadas/1/aforo")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":35}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").isNotEmpty())
                .andExpect(jsonPath("$.error")
                        .value(not(containsString("jornadas_plazas_ocupadas_check"))));
    }

    @Test
    void deberia_responder_200_al_actualizar_estado() throws Exception {
        when(jornadaService.cambiarEstado(1L, EstadoJornada.CERRADO)).thenReturn(
                new JornadaResponse(
                        1L, FECHA, LocalTime.of(10, 0), LocalTime.of(20, 30),
                        100, 40, 60, EstadoJornada.CERRADO, 300));

        mockMvc.perform(patch("/api/taquillero/jornadas/1/estado")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"CERRADO"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("CERRADO"));
    }

    @Test
    void deberia_responder_404_al_actualizar_estado_de_jornada_inexistente() throws Exception {
        when(jornadaService.cambiarEstado(99L, EstadoJornada.CERRADO))
                .thenThrow(new JornadaNoEncontradaException("Jornada no encontrada"));

        mockMvc.perform(patch("/api/taquillero/jornadas/99/estado")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"CERRADO"}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void deberia_crear_un_lote_de_jornadas_como_taquillero() throws Exception {
        when(jornadaService.crearLote(any(CrearJornadasLoteRequest.class))).thenReturn(
                new JornadasLoteResponse(List.of(
                        new JornadaResponse(
                                1L, FECHA, LocalTime.of(10, 0), LocalTime.of(20, 30),
                                100, 0, 100, EstadoJornada.ABIERTO, 300)), 1, 2));

        mockMvc.perform(post("/api/taquillero/jornadas/lote")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLote()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCreados").value(1))
                .andExpect(jsonPath("$.totalOmitidas").value(2))
                .andExpect(jsonPath("$.creadas").isArray());
    }

    @Test
    void deberia_responder_400_al_crear_lote_con_rango_invalido() throws Exception {
        when(jornadaService.crearLote(any(CrearJornadasLoteRequest.class)))
                .thenThrow(new IllegalArgumentException(
                        "El rango de fechas no puede superar los 31 dÃ­as"));

        mockMvc.perform(post("/api/taquillero/jornadas/lote")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLote()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_401_y_403_en_el_lote_de_jornadas() throws Exception {
        mockMvc.perform(post("/api/taquillero/jornadas/lote")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLote()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/taquillero/jornadas/lote")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLote()))
                .andExpect(status().isForbidden());
    }

    private String cuerpoCreacion() {
        return """
                {"fecha":"2026-07-15","aforoMaximo":100}
                """;
    }

    private String cuerpoLote() {
        return """
                {"fechaDesde":"2026-07-15","fechaHasta":"2026-07-17","aforoMaximo":100}
                """;
    }

    private String token(Rol rol) {
        return jwtService.generarToken(new Usuario(
                "Usuario Prueba",
                rol.name().toLowerCase() + "@demo.es",
                "$2a$10$hash",
                rol));
    }
}

