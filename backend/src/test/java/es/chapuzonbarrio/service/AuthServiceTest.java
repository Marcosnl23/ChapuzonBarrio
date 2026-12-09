package es.chapuzonbarrio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import es.chapuzonbarrio.model.AuthResponse;
import es.chapuzonbarrio.model.LoginRequest;
import es.chapuzonbarrio.model.RegisterRequest;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.model.UsuarioResponse;
import es.chapuzonbarrio.repository.UsuarioRepository;
import es.chapuzonbarrio.security.JwtService;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class AuthServiceTest {

    private UsuarioRepository usuarioRepository;
    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        usuarioRepository = mock(UsuarioRepository.class);
        passwordEncoder = new BCryptPasswordEncoder();
        jwtService = mock(JwtService.class);
        authService = new AuthService(usuarioRepository, passwordEncoder, jwtService);
    }

    @Test
    void deberia_autenticar_vecino_con_credenciales_validas() {
        Usuario vecino = new Usuario(
                "Ana Vecina",
                "vecino@demo.es",
                passwordEncoder.encode("Demo1234!"),
                Rol.VECINO);
        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es")).thenReturn(Optional.of(vecino));
        when(jwtService.generarToken(vecino)).thenReturn("jwt-vecino");

        AuthResponse response = authService.login(new LoginRequest("vecino@demo.es", "Demo1234!"));

        assertThat(response.token()).isEqualTo("jwt-vecino");
        assertThat(response.usuario().email()).isEqualTo("vecino@demo.es");
        assertThat(response.usuario().nombre()).isEqualTo("Ana Vecina");
        assertThat(response.usuario().rol()).isEqualTo(Rol.VECINO);
    }

    @Test
    void deberia_autenticar_taquillero_con_credenciales_validas() {
        Usuario taquillero = new Usuario(
                "Luis Taquilla",
                "taquillero@demo.es",
                passwordEncoder.encode("Demo1234!"),
                Rol.TAQUILLERO);
        when(usuarioRepository.findByEmailIgnoreCase("taquillero@demo.es")).thenReturn(Optional.of(taquillero));
        when(jwtService.generarToken(taquillero)).thenReturn("jwt-taquillero");

        AuthResponse response = authService.login(new LoginRequest("taquillero@demo.es", "Demo1234!"));

        assertThat(response.token()).isEqualTo("jwt-taquillero");
        assertThat(response.usuario().email()).isEqualTo("taquillero@demo.es");
        assertThat(response.usuario().rol()).isEqualTo(Rol.TAQUILLERO);
    }

    @Test
    void deberia_rechazar_login_con_email_inexistente_o_password_incorrecta_con_mensaje_generico() {
        Usuario vecino = new Usuario(
                "Ana Vecina",
                "vecino@demo.es",
                passwordEncoder.encode("Demo1234!"),
                Rol.VECINO);
        when(usuarioRepository.findByEmailIgnoreCase("noexiste@demo.es")).thenReturn(Optional.empty());
        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es")).thenReturn(Optional.of(vecino));

        CredencialesInvalidasException errorEmail = catchThrowableOfType(
                CredencialesInvalidasException.class,
                () -> authService.login(new LoginRequest("noexiste@demo.es", "Demo1234!")));
        CredencialesInvalidasException errorPassword = catchThrowableOfType(
                CredencialesInvalidasException.class,
                () -> authService.login(new LoginRequest("vecino@demo.es", "Incorrecta!")));

        assertThat(errorEmail).isNotNull();
        assertThat(errorPassword).isNotNull();
        assertThat(errorEmail.getMessage()).isNotBlank();
        assertThat(errorEmail.getMessage()).isEqualTo(errorPassword.getMessage());
    }

    @Test
    void deberia_registrar_vecino_con_hash_bcrypt_y_rol_fijo_vecino() {
        when(usuarioRepository.existsByEmailIgnoreCase("nuevo@demo.es")).thenReturn(false);
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtService.generarToken(any(Usuario.class))).thenReturn("jwt-nuevo");

        AuthResponse response = authService.register(
                new RegisterRequest("Carlos Nuevo", "nuevo@demo.es", "ClaveSegura1!"));

        ArgumentCaptor<Usuario> captor = ArgumentCaptor.forClass(Usuario.class);
        verify(usuarioRepository).save(captor.capture());
        Usuario guardado = captor.getValue();

        assertThat(guardado.getRol()).isEqualTo(Rol.VECINO);
        assertThat(guardado.getEmail()).isEqualTo("nuevo@demo.es");
        assertThat(guardado.getPasswordHash()).isNotEqualTo("ClaveSegura1!");
        assertThat(guardado.getPasswordHash()).startsWith("$2");
        assertThat(passwordEncoder.matches("ClaveSegura1!", guardado.getPasswordHash())).isTrue();

        assertThat(response.token()).isEqualTo("jwt-nuevo");
        assertThat(response.usuario().rol()).isEqualTo(Rol.VECINO);
    }

    @Test
    void deberia_rechazar_registro_con_email_duplicado() {
        when(usuarioRepository.existsByEmailIgnoreCase("vecino@demo.es")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(
                new RegisterRequest("Otro", "vecino@demo.es", "ClaveSegura1!")))
                .isInstanceOf(EmailYaRegistradoException.class);

        verify(usuarioRepository, never()).save(any());
    }

    @Test
    void deberia_devolver_perfil_autenticado_sin_exponer_hash_de_contrasena() {
        Usuario vecino = new Usuario(
                "Ana Vecina",
                "vecino@demo.es",
                passwordEncoder.encode("Demo1234!"),
                Rol.VECINO);
        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es")).thenReturn(Optional.of(vecino));

        UsuarioResponse perfil = authService.obtenerPerfil("vecino@demo.es");

        assertThat(perfil.email()).isEqualTo("vecino@demo.es");
        assertThat(perfil.nombre()).isEqualTo("Ana Vecina");
        assertThat(perfil.rol()).isEqualTo(Rol.VECINO);
    }
}
