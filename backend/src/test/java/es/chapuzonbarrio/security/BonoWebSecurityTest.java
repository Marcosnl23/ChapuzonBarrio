package es.chapuzonbarrio.security;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import es.chapuzonbarrio.controller.BonoController;
import es.chapuzonbarrio.controller.GlobalExceptionHandler;
import es.chapuzonbarrio.filter.JwtAuthenticationFilter;
import es.chapuzonbarrio.model.Bono;
import es.chapuzonbarrio.model.BonoResponse;
import es.chapuzonbarrio.model.EstadoBono;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.service.BonoService;
import es.chapuzonbarrio.service.ConflictoBonoException;
import es.chapuzonbarrio.service.UsuarioBonoNoEncontradoException;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = BonoController.class)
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
class BonoWebSecurityTest {

    private static final LocalDate HOY = LocalDate.of(2026, 7, 15);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private BonoService bonoService;

    @Test
    void deberia_responder_401_al_comprar_bono_sin_token() throws Exception {
        mockMvc.perform(post("/api/vecino/bonos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"DIEZ_BANOS\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deberia_responder_403_al_comprar_bono_con_rol_taquillero() throws Exception {
        mockMvc.perform(post("/api/vecino/bonos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"DIEZ_BANOS\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_responder_403_al_listar_bonos_propios_con_rol_taquillero() throws Exception {
        mockMvc.perform(get("/api/vecino/bonos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO)))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_responder_403_al_emitir_bono_con_rol_vecino() throws Exception {
        mockMvc.perform(post("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"emailVecino":"vecino@demo.es","tipo":"DIEZ_BANOS"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_responder_403_al_listar_bonos_de_taquillero_con_rol_vecino() throws Exception {
        mockMvc.perform(get("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .param("emailVecino", "vecino@demo.es"))
                .andExpect(status().isForbidden());
    }

    @Test
    void deberia_responder_201_al_comprar_bono_como_vecino() throws Exception {
        when(bonoService.comprar(eq("vecino@demo.es"), eq(TipoBono.DIEZ_BANOS)))
                .thenReturn(new BonoResponse(
                        1L, 7L, TipoBono.DIEZ_BANOS, 10, 10,
                        HOY, HOY.plusDays(90), EstadoBono.ACTIVO, 2000));

        mockMvc.perform(post("/api/vecino/bonos")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"DIEZ_BANOS\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.tipo").value("DIEZ_BANOS"))
                .andExpect(jsonPath("$.usosTotales").value(10))
                .andExpect(jsonPath("$.usosRestantes").value(10))
                .andExpect(jsonPath("$.fechaCaducidad").value("2026-10-13"))
                .andExpect(jsonPath("$.estado").value("ACTIVO"))
                .andExpect(jsonPath("$.precioCentimos").value(2000));
    }

    @Test
    void deberia_responder_200_al_listar_bonos_propios() throws Exception {
        when(bonoService.listarPropios("vecino@demo.es"))
                .thenReturn(List.of(new BonoResponse(
                        1L, 7L, TipoBono.VEINTE_BANOS, 20, 0,
                        HOY, HOY.plusDays(90), EstadoBono.AGOTADO, 3500)));

        mockMvc.perform(get("/api/vecino/bonos")
                        .header("Authorization", "Bearer " + token(Rol.VECINO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].usosRestantes").value(0))
                .andExpect(jsonPath("$[0].estado").value("AGOTADO"));
    }

    @Test
    void deberia_responder_400_al_comprar_bono_con_tipo_nulo_o_desconocido() throws Exception {
        mockMvc.perform(post("/api/vecino/bonos")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":null}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/vecino/bonos")
                        .header("Authorization", "Bearer " + token(Rol.VECINO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"CINCO_BANOS\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_400_al_emitir_bono_con_email_invalido() throws Exception {
        String token = token(Rol.TAQUILLERO);

        mockMvc.perform(post("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"emailVecino\":\"\",\"tipo\":\"DIEZ_BANOS\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"emailVecino\":\"no-es-email\",\"tipo\":\"DIEZ_BANOS\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_400_al_consultar_bonos_sin_email_o_con_email_invalido() throws Exception {
        String token = token(Rol.TAQUILLERO);

        mockMvc.perform(get("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token)
                        .param("emailVecino", "no-es-email"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_201_al_emitir_bono_como_taquillero() throws Exception {
        when(bonoService.emitirEnTaquilla(eq("vecino@demo.es"), eq(TipoBono.VEINTE_BANOS)))
                .thenReturn(new BonoResponse(
                        5L, 7L, TipoBono.VEINTE_BANOS, 20, 20,
                        HOY, HOY.plusDays(90), EstadoBono.ACTIVO, 3500));

        mockMvc.perform(post("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"emailVecino":"vecino@demo.es","tipo":"VEINTE_BANOS"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.usuarioId").value(7))
                .andExpect(jsonPath("$.usosTotales").value(20));
    }

    @Test
    void deberia_responder_404_al_emitir_bono_a_usuario_inexistente() throws Exception {
        when(bonoService.emitirEnTaquilla(anyString(), any(TipoBono.class)))
                .thenThrow(new UsuarioBonoNoEncontradoException("El usuario no existe"));

        mockMvc.perform(post("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"emailVecino":"nadie@demo.es","tipo":"DIEZ_BANOS"}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void deberia_responder_409_al_emitir_bono_a_usuario_no_vecino() throws Exception {
        when(bonoService.emitirEnTaquilla(anyString(), any(TipoBono.class)))
                .thenThrow(new ConflictoBonoException("El usuario destino no es un vecino"));

        mockMvc.perform(post("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"emailVecino":"taquillero@demo.es","tipo":"DIEZ_BANOS"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("El usuario destino no es un vecino"));
    }

    @Test
    void deberia_responder_404_al_consultar_bonos_de_usuario_inexistente() throws Exception {
        when(bonoService.listarVecino("nadie@demo.es"))
                .thenThrow(new UsuarioBonoNoEncontradoException("El usuario no existe"));

        mockMvc.perform(get("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .param("emailVecino", "nadie@demo.es"))
                .andExpect(status().isNotFound());
    }

    @Test
    void deberia_responder_409_al_consultar_bonos_de_usuario_no_vecino() throws Exception {
        when(bonoService.listarVecino("taquillero@demo.es"))
                .thenThrow(new ConflictoBonoException("El usuario destino no es un vecino"));

        mockMvc.perform(get("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token(Rol.TAQUILLERO))
                        .param("emailVecino", "taquillero@demo.es"))
                .andExpect(status().isConflict());
    }

    @Test
    void deberia_responder_409_con_mensaje_generico_ante_error_tecnico() throws Exception {
        String token = token(Rol.TAQUILLERO);
        when(bonoService.listarVecino("vecino@demo.es"))
                .thenThrow(new ObjectOptimisticLockingFailureException(
                        Bono.class, 1L))
                .thenThrow(new DataIntegrityViolationException(
                        "constraint bonos_usos_restantes_check violated"));

        mockMvc.perform(get("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token)
                        .param("emailVecino", "vecino@demo.es"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error")
                        .value("Conflicto de concurrencia o integridad en el bono"))
                .andExpect(jsonPath("$.error").value(not(containsString("Bono"))));

        mockMvc.perform(get("/api/taquillero/bonos")
                        .header("Authorization", "Bearer " + token)
                        .param("emailVecino", "vecino@demo.es"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error")
                        .value("Conflicto de concurrencia o integridad en el bono"))
                .andExpect(jsonPath("$.error")
                        .value(not(containsString("bonos_usos_restantes_check"))));
    }

    private String token(Rol rol) {
        return jwtService.generarToken(new Usuario(
                "Usuario Prueba",
                rol.name().toLowerCase() + "@demo.es",
                "$2a$10$hash",
                rol));
    }
}

