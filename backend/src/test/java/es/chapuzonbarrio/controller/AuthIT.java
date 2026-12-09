package es.chapuzonbarrio.controller;

import static org.assertj.core.api.Assertions.assertThat;

import es.chapuzonbarrio.model.AuthResponse;
import es.chapuzonbarrio.model.LoginRequest;
import es.chapuzonbarrio.model.RegisterRequest;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.UsuarioResponse;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@TestPropertySource(properties = {
        "app.jwt.secret=test-secret-de-al-menos-32-bytes-para-ci-0001",
        "app.jwt.expiration-seconds=10800",
        "app.demo-seed.enabled=true"
})
class AuthIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void deberia_cargar_usuarios_demo_con_hash_bcrypt_en_postgresql() {
        String hashVecino = jdbcTemplate.queryForObject(
                "SELECT password_hash FROM usuarios WHERE email = ?",
                String.class,
                "vecino@demo.es");
        String hashTaquillero = jdbcTemplate.queryForObject(
                "SELECT password_hash FROM usuarios WHERE email = ?",
                String.class,
                "taquillero@demo.es");

        assertThat(hashVecino).isNotBlank().isNotEqualTo("Demo1234!").startsWith("$2");
        assertThat(hashTaquillero).isNotBlank().isNotEqualTo("Demo1234!").startsWith("$2");
    }

    @Test
    void deberia_completar_flujo_login_me_y_registro_extremo_a_extremo() {
        ResponseEntity<AuthResponse> loginVecino = restTemplate.postForEntity(
                "/api/auth/login",
                new LoginRequest("vecino@demo.es", "Demo1234!"),
                AuthResponse.class);

        assertThat(loginVecino.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(loginVecino.getBody()).isNotNull();
        assertThat(loginVecino.getBody().usuario().rol()).isEqualTo(Rol.VECINO);

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(loginVecino.getBody().token());
        ResponseEntity<UsuarioResponse> me = restTemplate.exchange(
                "/api/auth/me",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                UsuarioResponse.class);

        assertThat(me.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(me.getBody()).isNotNull();
        assertThat(me.getBody().email()).isEqualTo("vecino@demo.es");

        ResponseEntity<UsuarioResponse> meSinToken = restTemplate.getForEntity(
                "/api/auth/me",
                UsuarioResponse.class);
        assertThat(meSinToken.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        ResponseEntity<String> loginIncorrecto = restTemplate.postForEntity(
                "/api/auth/login",
                new LoginRequest("vecino@demo.es", "Incorrecta!"),
                String.class);
        assertThat(loginIncorrecto.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        ResponseEntity<AuthResponse> registroConRolInyectado = restTemplate.postForEntity(
                "/api/auth/register",
                Map.of(
                        "nombre", "Nuevo Vecino",
                        "email", "nuevo-it@demo.es",
                        "password", "ClaveSegura1!",
                        "rol", "TAQUILLERO"),
                AuthResponse.class);

        assertThat(registroConRolInyectado.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(registroConRolInyectado.getBody()).isNotNull();
        assertThat(registroConRolInyectado.getBody().usuario().rol()).isEqualTo(Rol.VECINO);

        ResponseEntity<String> registroDuplicado = restTemplate.postForEntity(
                "/api/auth/register",
                new RegisterRequest("Duplicado", "nuevo-it@demo.es", "ClaveSegura1!"),
                String.class);
        assertThat(registroDuplicado.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }
}
