package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.repository.UsuarioRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(name = "app.demo-seed.enabled", havingValue = "true")
public class DemoUsersSeeder implements ApplicationRunner {

    private static final String DEMO_PASSWORD = "Demo1234!";

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    public DemoUsersSeeder(UsuarioRepository usuarioRepository, PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        seedIfAbsent("Ana Vecina", "vecino@demo.es", Rol.VECINO);
        seedIfAbsent("Luis Taquilla", "taquillero@demo.es", Rol.TAQUILLERO);
    }

    private void seedIfAbsent(String nombre, String email, Rol rol) {
        if (!usuarioRepository.existsByEmailIgnoreCase(email)) {
            usuarioRepository.save(new Usuario(nombre, email, passwordEncoder.encode(DEMO_PASSWORD), rol));
        }
    }
}
