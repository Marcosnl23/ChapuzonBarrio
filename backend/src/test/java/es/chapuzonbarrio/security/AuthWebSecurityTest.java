package es.chapuzonbarrio.security;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import es.chapuzonbarrio.controller.AuthController;
import es.chapuzonbarrio.controller.GlobalExceptionHandler;
import es.chapuzonbarrio.filter.JwtAuthenticationFilter;
import es.chapuzonbarrio.model.AuthResponse;
import es.chapuzonbarrio.model.LoginRequest;
import es.chapuzonbarrio.model.RegisterRequest;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.model.UsuarioResponse;
import es.chapuzonbarrio.service.AuthService;
import es.chapuzonbarrio.service.CredencialesInvalidasException;
import es.chapuzonbarrio.service.EmailYaRegistradoException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@WebMvcTest(controllers = {AuthController.class, AuthWebSecurityTest.RoleProbeController.class})
@Import({
        SecurityConfig.class,
        JwtAuthenticationFilter.class,
        GlobalExceptionHandler.class,
        JwtService.class,
        AuthWebSecurityTest.RoleProbeController.class
})
@TestPropertySource(properties = {
        "app.jwt.secret=secreto-jwt-chapuzon-barrio-de-al-menos-32-bytes",
        "app.jwt.expiration-seconds=10800"
})
class AuthWebSecurityTest {

    private static final String SECRET = "secreto-jwt-chapuzon-barrio-de-al-menos-32-bytes";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private AuthService authService;

    @RestController
    static class RoleProbeController {

        @GetMapping("/api/vecino/test-ping")
        String pingVecino() {
            return "ok-vecino";
        }

        @GetMapping("/api/taquillero/test-ping")
        String pingTaquillero() {
            return "ok-taquillero";
        }
    }

    @Test
    void deberia_responder_200_al_hacer_login_valido() throws Exception {
        AuthResponse response = new AuthResponse(
                "jwt-token",
                new UsuarioResponse(1L, "vecino@demo.es", "Ana Vecina", Rol.VECINO));
        when(authService.login(new LoginRequest("vecino@demo.es", "Demo1234!"))).thenReturn(response);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"vecino@demo.es","password":"Demo1234!"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("jwt-token"))
                .andExpect(jsonPath("$.usuario.email").value("vecino@demo.es"))
                .andExpect(jsonPath("$.usuario.rol").value("VECINO"));
    }

    @Test
    void deberia_responder_401_en_login_con_credenciales_invalidas() throws Exception {
        when(authService.login(any()))
                .thenThrow(new CredencialesInvalidasException("Credenciales inválidas"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"vecino@demo.es","password":"mal"}
                                """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deberia_responder_400_en_login_con_email_o_password_invalidos() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"no-es-email","password":"Demo1234!"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"vecino@demo.es","password":""}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_responder_200_en_me_con_jwt_valido_sin_campo_password() throws Exception {
        String token = jwtService.generarToken(
                new Usuario("Ana Vecina", "vecino@demo.es", "$2a$10$hash", Rol.VECINO));
        when(authService.obtenerPerfil("vecino@demo.es"))
                .thenReturn(new UsuarioResponse(1L, "vecino@demo.es", "Ana Vecina", Rol.VECINO));

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.email").value("vecino@demo.es"))
                .andExpect(jsonPath("$.nombre").value("Ana Vecina"))
                .andExpect(jsonPath("$.rol").value("VECINO"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void deberia_responder_401_en_me_sin_cabecera_authorization_o_sin_bearer() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Basic dXNlcjpwYXNz"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deberia_responder_401_en_me_con_jwt_invalido_alterado_o_expirado() throws Exception {
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer token.malformado"))
                .andExpect(status().isUnauthorized());

        SecretKey otraClave = Keys.hmacShaKeyFor(
                "otro-secreto-diferente-pero-tambien-de-32-bytes".getBytes(StandardCharsets.UTF_8));
        String tokenAlterado = Jwts.builder()
                .subject("vecino@demo.es")
                .claim("role", "VECINO")
                .issuedAt(Date.from(Instant.now()))
                .expiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(otraClave)
                .compact();

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + tokenAlterado))
                .andExpect(status().isUnauthorized());

        SecretKey claveValida = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        String tokenExpirado = Jwts.builder()
                .subject("vecino@demo.es")
                .claim("role", "VECINO")
                .issuedAt(Date.from(Instant.now().minusSeconds(12000)))
                .expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(claveValida)
                .compact();

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + tokenExpirado))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deberia_responder_403_al_cruzar_roles_vecino_y_taquillero() throws Exception {
        String tokenVecino = jwtService.generarToken(
                new Usuario("Ana Vecina", "vecino@demo.es", "$2a$10$hash", Rol.VECINO));
        String tokenTaquillero = jwtService.generarToken(
                new Usuario("Luis Taquilla", "taquillero@demo.es", "$2a$10$hash", Rol.TAQUILLERO));

        mockMvc.perform(get("/api/taquillero/test-ping")
                        .header("Authorization", "Bearer " + tokenVecino))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/vecino/test-ping")
                        .header("Authorization", "Bearer " + tokenTaquillero))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/vecino/test-ping")
                        .header("Authorization", "Bearer " + tokenVecino))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/taquillero/test-ping")
                        .header("Authorization", "Bearer " + tokenTaquillero))
                .andExpect(status().isOk());
    }

    @Test
    void deberia_responder_201_al_registrar_vecino_valido() throws Exception {
        AuthResponse response = new AuthResponse(
                "jwt-nuevo",
                new UsuarioResponse(2L, "nuevo@demo.es", "Carlos Nuevo", Rol.VECINO));
        when(authService.register(new RegisterRequest("Carlos Nuevo", "nuevo@demo.es", "ClaveSegura1!")))
                .thenReturn(response);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Carlos Nuevo","email":"nuevo@demo.es","password":"ClaveSegura1!"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").value("jwt-nuevo"))
                .andExpect(jsonPath("$.usuario.rol").value("VECINO"));
    }

    @Test
    void deberia_responder_409_al_registrar_email_duplicado() throws Exception {
        when(authService.register(any()))
                .thenThrow(new EmailYaRegistradoException("Email ya registrado"));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Ana","email":"vecino@demo.es","password":"ClaveSegura1!"}
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void deberia_responder_400_al_registrar_con_datos_invalidos() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"","email":"nuevo@demo.es","password":"ClaveSegura1!"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Carlos","email":"invalido","password":"ClaveSegura1!"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Carlos","email":"nuevo@demo.es","password":"123"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void deberia_ignorar_rol_taquillero_en_registro_y_denegar_con_403_en_ruta_taquillero() throws Exception {
        AuthResponse response = new AuthResponse(
                "jwt-vecino",
                new UsuarioResponse(3L, "listillo@demo.es", "Listillo", Rol.VECINO));
        when(authService.register(new RegisterRequest("Listillo", "listillo@demo.es", "ClaveSegura1!")))
                .thenReturn(response);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Listillo","email":"listillo@demo.es","password":"ClaveSegura1!","rol":"TAQUILLERO"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.usuario.rol").value("VECINO"));

        String tokenVecino = jwtService.generarToken(
                new Usuario("Listillo", "listillo@demo.es", "$2a$10$hash", Rol.VECINO));

        mockMvc.perform(get("/api/taquillero/test-ping")
                        .header("Authorization", "Bearer " + tokenVecino))
                .andExpect(status().isForbidden());
    }
}
