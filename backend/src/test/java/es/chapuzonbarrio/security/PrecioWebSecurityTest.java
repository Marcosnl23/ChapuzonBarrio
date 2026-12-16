package es.chapuzonbarrio.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import es.chapuzonbarrio.controller.GlobalExceptionHandler;
import es.chapuzonbarrio.controller.PrecioController;
import es.chapuzonbarrio.filter.JwtAuthenticationFilter;
import es.chapuzonbarrio.service.PrecioService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = PrecioController.class)
@Import({
        SecurityConfig.class,
        JwtAuthenticationFilter.class,
        JwtService.class,
        GlobalExceptionHandler.class,
        PrecioService.class
})
@EnableConfigurationProperties(PreciosProperties.class)
@TestPropertySource(properties = {
        "app.jwt.secret=secreto-jwt-chapuzon-barrio-de-al-menos-32-bytes",
        "app.jwt.expiration-seconds=10800",
        "app.precios.entrada-entre-semana-centimos=310",
        "app.precios.entrada-fin-semana-centimos=460",
        "app.precios.bono-diez-centimos=2010",
        "app.precios.bono-veinte-centimos=3510"
})
class PrecioWebSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void deberia_devolver_200_con_los_cuatro_precios_configurados_sin_autenticar() throws Exception {
        mockMvc.perform(get("/api/precios"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entradaEntreSemanaCentimos").value(310))
                .andExpect(jsonPath("$.entradaFinSemanaCentimos").value(460))
                .andExpect(jsonPath("$.bonoDiezCentimos").value(2010))
                .andExpect(jsonPath("$.bonoVeinteCentimos").value(3510));
    }
}
