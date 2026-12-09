package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.AuthResponse;
import es.chapuzonbarrio.model.LoginRequest;
import es.chapuzonbarrio.model.RegisterRequest;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.model.UsuarioResponse;
import es.chapuzonbarrio.repository.UsuarioRepository;
import es.chapuzonbarrio.security.JwtService;
import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private static final String ERROR_CREDENCIALES = "Credenciales inválidas";

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        Usuario usuario = usuarioRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new CredencialesInvalidasException(ERROR_CREDENCIALES));
        if (!passwordEncoder.matches(request.password(), usuario.getPasswordHash())) {
            throw new CredencialesInvalidasException(ERROR_CREDENCIALES);
        }
        return new AuthResponse(jwtService.generarToken(usuario), toUsuarioResponse(usuario));
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        String nombre = request.nombre().trim();
        if (usuarioRepository.existsByEmailIgnoreCase(email)) {
            throw new EmailYaRegistradoException("El email ya está registrado");
        }
        Usuario nuevo = new Usuario(
                nombre,
                email,
                passwordEncoder.encode(request.password()),
                Rol.VECINO);
        Usuario guardado = usuarioRepository.save(nuevo);
        return new AuthResponse(jwtService.generarToken(guardado), toUsuarioResponse(guardado));
    }

    @Transactional(readOnly = true)
    public UsuarioResponse obtenerPerfil(String email) {
        Usuario usuario = usuarioRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new CredencialesInvalidasException(ERROR_CREDENCIALES));
        return toUsuarioResponse(usuario);
    }

    private static UsuarioResponse toUsuarioResponse(Usuario usuario) {
        return new UsuarioResponse(
                usuario.getId(),
                usuario.getEmail(),
                usuario.getNombre(),
                usuario.getRol());
    }
}
