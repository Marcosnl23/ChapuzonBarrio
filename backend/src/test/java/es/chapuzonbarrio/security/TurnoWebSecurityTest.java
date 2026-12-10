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

import es.chapuzonbarrio.controller.TurnoController;
import es.chapuzonbarrio.controller.GlobalExceptionHandler;
import es.chapuzonbarrio.filter.JwtAuthenticationFilter;
import es.chapuzonbarrio.model.CrearTurnoRequest;
import es.chapuzonbarrio.model.CrearTurnosLoteRequest;
import es.chapuzonbarrio.model.EstadoTurno;
import es.chapuzonbarrio.model.FranjaTurno;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.TurnoResponse;
import es.chapuzonbarrio.model.TurnosLoteResponse;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.service.ConflictoAforoTurnoException;
import es.chapuzonbarrio.service.HorarioTurnoInvalidoException;
import es.chapuzonbarrio.service.TurnoDuplicadoException;
import es.chapuzonbarrio.service.TurnoNoEncontradoException;
import es.chapuzonbarrio.service.TurnoService;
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

@WebMvcTest(controllers = TurnoController.class)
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
class TurnoWebSecurityTest {

    private static final LocalDate FECHA = LocalDate.of(2026, 7, 15);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private TurnoService turnoService;

    @Test
    void deberia_permitir_get_publico_de_turnos_ordenado_por_franja() throws Exception {
        TurnoResponse manana = new TurnoResponse(
                1L, FECHA, FranjaTurno.MANANA, LocalTime.of(10, 0), LocalTime.of(14, 30),
                100, 40, 60, EstadoTurno.ABIERTO);
        TurnoResponse tarde = new TurnoResponse(
                2L, FECHA, FranjaTurno.TARDE, LocalTime.of(15, 30), LocalTime.of(20, 30),
                80, 0, 80, EstadoTurno.ABIERTO);
        when(turnoService.listarPorFecha(FECHA)).thenReturn(List.of(manana, tarde));

        mockMvc.perform(get("/api/turnos").param("fecha", "2026-07-15"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].franja").value("MANANA"))
                .andExpect(jsonPath("$[0].plazasLibres").value(60))
                .andExpect(jsonPath("$[1].franja").value("TARDE"))
                .andExpect(jsonPath("$[1].plazasLibres").value(80));
    }

    @Test
    void deberia_responder_400_en_get_publico_sin_fecha() throws Exception {
        mockMvc.perform(get("/api/turnos"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_400_en_get_publico_con_fecha_invalida() throws Exception {
        mockMvc.perform(get("/api/turnos").param("fecha", "15-07-2026"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_400_en_get_publico_con_fecha_vacia() throws Exception {
        mockMvc.perform(get("/api/turnos").param("fecha", ""))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_401_al_crear_turno_sin_token() throws Exception {
        mockMvc.perform(post("/api/taquillero/turnos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCreacion()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deberia_responder_403_al_crear_turno_con_rol_vecino() throws Exception {
        mockMvc.perform(post("/api/taquillero/turnos")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCreacion()))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_responder_201_al_crear_turno_con_rol_taquillero() throws Exception {
        TurnoResponse respuesta = new TurnoResponse(
                1L, FECHA, FranjaTurno.MANANA, LocalTime.of(10, 0), LocalTime.of(14, 30),
                100, 0, 100, EstadoTurno.ABIERTO);
        when(turnoService.crear(any(CrearTurnoRequest.class))).thenReturn(respuesta);

        mockMvc.perform(post("/api/taquillero/turnos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCreacion()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.plazasLibres").value(100))
                .andExpect(jsonPath("$.estado").value("ABIERTO"));
    }

    @Test
    void deberia_responder_400_al_crear_turno_con_datos_invalidos() throws Exception {
        String token = token(Rol.TAQUILLERO);

        mockMvc.perform(post("/api/taquillero/turnos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fecha":"2026-07-15","franja":"MANANA","aforoMaximo":0}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/taquillero/turnos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"franja":"MANANA","aforoMaximo":100}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/taquillero/turnos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fecha":"2026-07-15","franja":"NOCHE","aforoMaximo":100}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_400_al_crear_turno_con_horario_invalido() throws Exception {
        when(turnoService.crear(any(CrearTurnoRequest.class)))
                .thenThrow(new HorarioTurnoInvalidoException("Horario inválido"));

        mockMvc.perform(post("/api/taquillero/turnos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fecha":"2026-07-15","franja":"MANANA","aforoMaximo":100,
                                 "horaInicio":"14:00","horaFin":"13:00"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_409_al_crear_turno_duplicado() throws Exception {
        when(turnoService.crear(any(CrearTurnoRequest.class)))
                .thenThrow(new TurnoDuplicadoException("Turno duplicado"));

        mockMvc.perform(post("/api/taquillero/turnos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCreacion()))
                .andExpect(status().isConflict());
    }

    @Test
    void deberia_responder_200_al_actualizar_aforo() throws Exception {
        when(turnoService.actualizarAforo(eq(1L), eq(120))).thenReturn(new TurnoResponse(
                1L, FECHA, FranjaTurno.MANANA, LocalTime.of(10, 0), LocalTime.of(14, 30),
                120, 40, 80, EstadoTurno.ABIERTO));

        mockMvc.perform(patch("/api/taquillero/turnos/1/aforo")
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
    void deberia_responder_404_al_actualizar_aforo_de_turno_inexistente() throws Exception {
        when(turnoService.actualizarAforo(eq(99L), anyInt()))
                .thenThrow(new TurnoNoEncontradoException("Turno no encontrado"));

        mockMvc.perform(patch("/api/taquillero/turnos/99/aforo")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":120}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void deberia_responder_409_al_actualizar_aforo_inferior_a_plazas_ocupadas() throws Exception {
        when(turnoService.actualizarAforo(1L, 35))
                .thenThrow(new ConflictoAforoTurnoException("Aforo insuficiente"));

        mockMvc.perform(patch("/api/taquillero/turnos/1/aforo")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":35}
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void deberia_responder_409_con_mensaje_generico_ante_colision_optimista_o_integridad() throws Exception {
        String token = token(Rol.TAQUILLERO);
        when(turnoService.actualizarAforo(1L, 35))
                .thenThrow(new OptimisticLockingFailureException(
                        "Hibernate internal row version mismatch"))
                .thenThrow(new DataIntegrityViolationException(
                        "constraint turnos_plazas_ocupadas_check violated"));

        mockMvc.perform(patch("/api/taquillero/turnos/1/aforo")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":35}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").exists())
                .andExpect(jsonPath("$.error").isNotEmpty())
                .andExpect(jsonPath("$.error").value(not(containsString("Hibernate"))));

        mockMvc.perform(patch("/api/taquillero/turnos/1/aforo")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"aforoMaximo":35}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").exists())
                .andExpect(jsonPath("$.error").isNotEmpty())
                .andExpect(jsonPath("$.error")
                        .value(not(containsString("turnos_plazas_ocupadas_check"))));
    }

    @Test
    void deberia_responder_200_al_actualizar_estado() throws Exception {
        when(turnoService.cambiarEstado(1L, EstadoTurno.CERRADO)).thenReturn(new TurnoResponse(
                1L, FECHA, FranjaTurno.MANANA, LocalTime.of(10, 0), LocalTime.of(14, 30),
                100, 40, 60, EstadoTurno.CERRADO));

        mockMvc.perform(patch("/api/taquillero/turnos/1/estado")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"CERRADO"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("CERRADO"));
    }

    @Test
    void deberia_responder_404_al_actualizar_estado_de_turno_inexistente() throws Exception {
        when(turnoService.cambiarEstado(99L, EstadoTurno.CERRADO))
                .thenThrow(new TurnoNoEncontradoException("Turno no encontrado"));

        mockMvc.perform(patch("/api/taquillero/turnos/99/estado")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"CERRADO"}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void deberia_permitir_get_publico_de_un_turno_por_id() throws Exception {
        when(turnoService.obtenerPorId(1L)).thenReturn(new TurnoResponse(
                1L, FECHA, FranjaTurno.MANANA, LocalTime.of(10, 0), LocalTime.of(14, 30),
                100, 40, 60, EstadoTurno.ABIERTO));

        mockMvc.perform(get("/api/turnos/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.fecha").value("2026-07-15"))
                .andExpect(jsonPath("$.franja").value("MANANA"))
                .andExpect(jsonPath("$.horaInicio").value("10:00:00"))
                .andExpect(jsonPath("$.horaFin").value("14:30:00"))
                .andExpect(jsonPath("$.plazasLibres").value(60));
    }

    @Test
    void deberia_responder_404_al_consultar_un_turno_inexistente() throws Exception {
        when(turnoService.obtenerPorId(99L))
                .thenThrow(new TurnoNoEncontradoException("El turno 99 no existe"));

        mockMvc.perform(get("/api/turnos/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("El turno 99 no existe"));
    }

    @Test
    void deberia_crear_un_lote_de_turnos_como_taquillero() throws Exception {
        when(turnoService.crearLote(any(CrearTurnosLoteRequest.class))).thenReturn(
                new TurnosLoteResponse(List.of(
                        new TurnoResponse(
                                1L, FECHA, FranjaTurno.MANANA,
                                LocalTime.of(10, 0), LocalTime.of(14, 30),
                                100, 0, 100, EstadoTurno.ABIERTO),
                        new TurnoResponse(
                                2L, FECHA, FranjaTurno.TARDE,
                                LocalTime.of(15, 30), LocalTime.of(20, 30),
                                80, 0, 80, EstadoTurno.ABIERTO)),
                        2, 0));

        mockMvc.perform(post("/api/taquillero/turnos/lote")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLote()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCreados").value(2))
                .andExpect(jsonPath("$.totalOmitidos").value(0))
                .andExpect(jsonPath("$.creados[0].franja").value("MANANA"));
    }

    @Test
    void deberia_responder_400_al_crear_lote_con_rango_invalido() throws Exception {
        when(turnoService.crearLote(any(CrearTurnosLoteRequest.class)))
                .thenThrow(new IllegalArgumentException(
                        "El rango de fechas no puede superar los 14 días"));

        mockMvc.perform(post("/api/taquillero/turnos/lote")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLote()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error")
                        .value("El rango de fechas no puede superar los 14 días"));
    }

    @Test
    void deberia_responder_401_y_403_en_el_lote_de_turnos() throws Exception {
        mockMvc.perform(post("/api/taquillero/turnos/lote")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLote()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/taquillero/turnos/lote")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLote()))
                .andExpect(status().isForbidden());
    }

    private String cuerpoCreacion() {
        return """
                {"fecha":"2026-07-15","franja":"MANANA","aforoMaximo":100}
                """;
    }

    private String cuerpoLote() {
        return """
                {"fechaDesde":"2026-07-15","fechaHasta":"2026-07-17",
                 "aforoManana":100,"aforoTarde":80}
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
