package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.BonoResponse;
import es.chapuzonbarrio.model.CrearReservaVecinoRequest;
import es.chapuzonbarrio.model.Jornada;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.repository.BonoRepository;
import es.chapuzonbarrio.repository.JornadaRepository;
import es.chapuzonbarrio.repository.ReservaRepository;
import es.chapuzonbarrio.repository.UsuarioRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.demo-seed.enabled", havingValue = "true")
public class DemoUsersSeeder implements ApplicationRunner {

    private static final String DEMO_PASSWORD = "Demo1234!";
    private static final String VECINO_EMAIL = "vecino@demo.es";
    private static final String TAQUILLERO_EMAIL = "taquillero@demo.es";
    private static final int DIAS_JORNADAS_DEMO = 7;
    private static final int AFORO_DEMO = 100;
    private static final LocalTime HORA_INICIO_DEMO = LocalTime.of(10, 0);
    private static final LocalTime HORA_FIN_DEMO = LocalTime.of(20, 30);

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JornadaRepository jornadaRepository;
    private final BonoRepository bonoRepository;
    private final BonoService bonoService;
    private final ReservaRepository reservaRepository;
    private final ReservaService reservaService;
    private final Clock clock;
    private final boolean datosDemoEnabled;

    public DemoUsersSeeder(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            JornadaRepository jornadaRepository,
            BonoRepository bonoRepository,
            BonoService bonoService,
            ReservaRepository reservaRepository,
            ReservaService reservaService,
            Clock clock) {
        this(
                usuarioRepository,
                passwordEncoder,
                jornadaRepository,
                bonoRepository,
                bonoService,
                reservaRepository,
                reservaService,
                clock,
                true);
    }

    @Autowired
    public DemoUsersSeeder(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            JornadaRepository jornadaRepository,
            BonoRepository bonoRepository,
            BonoService bonoService,
            ReservaRepository reservaRepository,
            ReservaService reservaService,
            Clock clock,
            @Value("${app.demo-seed.datos-demo:true}") boolean datosDemoEnabled) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.jornadaRepository = jornadaRepository;
        this.bonoRepository = bonoRepository;
        this.bonoService = bonoService;
        this.reservaRepository = reservaRepository;
        this.reservaService = reservaService;
        this.clock = clock;
        this.datosDemoEnabled = datosDemoEnabled;
    }

    @Override
    public void run(ApplicationArguments args) {
        Usuario vecino = seedUserIfAbsent("Ana Vecina", VECINO_EMAIL, Rol.VECINO);
        seedUserIfAbsent("Luis Taquilla", TAQUILLERO_EMAIL, Rol.TAQUILLERO);

        if (!datosDemoEnabled) {
            return;
        }

        List<Jornada> jornadas = seedJornadasIfEmpty();
        Long bonoId = seedBonosIfEmpty(vecino);
        seedReservaIfEmpty(vecino, jornadas, bonoId);
    }

    private Usuario seedUserIfAbsent(String nombre, String email, Rol rol) {
        return usuarioRepository.findByEmailIgnoreCase(email)
                .orElseGet(() -> usuarioRepository.save(
                        new Usuario(nombre, email, passwordEncoder.encode(DEMO_PASSWORD), rol)));
    }

    private List<Jornada> seedJornadasIfEmpty() {
        LocalDate hoy = LocalDate.now(clock);
        if (jornadaRepository.count() > 0) {
            return jornadaRepository.findByFechaBetweenOrderByFechaAsc(
                    hoy, hoy.plusDays(DIAS_JORNADAS_DEMO - 1L));
        }

        List<Jornada> creadas = new ArrayList<>();
        for (int i = 0; i < DIAS_JORNADAS_DEMO; i++) {
            Jornada jornada = new Jornada(
                    hoy.plusDays(i), HORA_INICIO_DEMO, HORA_FIN_DEMO, AFORO_DEMO);
            creadas.add(jornadaRepository.save(jornada));
        }
        return creadas;
    }

    private Long seedBonosIfEmpty(Usuario vecino) {
        var existentes = bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(vecino.getId());
        if (!existentes.isEmpty()) {
            return existentes.get(0).getId();
        }
        BonoResponse bono20 = bonoService.comprar(VECINO_EMAIL, TipoBono.VEINTE_BANOS);
        bonoService.comprar(VECINO_EMAIL, TipoBono.DIEZ_BANOS);
        return bono20.id();
    }

    private void seedReservaIfEmpty(Usuario vecino, List<Jornada> jornadas, Long bonoId) {
        if (!reservaRepository.findByUsuarioIdOrderByCreadoEnDescIdDesc(vecino.getId()).isEmpty()) {
            return;
        }
        if (jornadas.size() < 2) {
            return;
        }
        Jornada jornadaManana = jornadas.get(1);
        reservaService.reservarVecino(
                VECINO_EMAIL,
                new CrearReservaVecinoRequest(jornadaManana.getId(), 1, bonoId));
    }
}
