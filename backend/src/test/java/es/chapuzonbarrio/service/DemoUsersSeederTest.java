package es.chapuzonbarrio.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import es.chapuzonbarrio.model.Bono;
import es.chapuzonbarrio.model.BonoResponse;
import es.chapuzonbarrio.model.CrearReservaVecinoRequest;
import es.chapuzonbarrio.model.EstadoBono;
import es.chapuzonbarrio.model.Jornada;
import es.chapuzonbarrio.model.Reserva;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.repository.BonoRepository;
import es.chapuzonbarrio.repository.JornadaRepository;
import es.chapuzonbarrio.repository.ReservaRepository;
import es.chapuzonbarrio.repository.UsuarioRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

class DemoUsersSeederTest {

    private static final Clock FIXED_CLOCK =
            Clock.fixed(Instant.parse("2026-07-01T09:00:00Z"), ZoneOffset.UTC);

    @Test
    void deberia_precargar_usuarios_jornadas_bonos_y_reserva_cuando_bd_esta_vacia() {
        UsuarioRepository usuarioRepository = mock(UsuarioRepository.class);
        PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
        JornadaRepository jornadaRepository = mock(JornadaRepository.class);
        BonoRepository bonoRepository = mock(BonoRepository.class);
        BonoService bonoService = mock(BonoService.class);
        ReservaRepository reservaRepository = mock(ReservaRepository.class);
        ReservaService reservaService = mock(ReservaService.class);

        when(passwordEncoder.encode("Demo1234!")).thenReturn("encoded");
        when(usuarioRepository.findByEmailIgnoreCase(any())).thenReturn(Optional.empty());
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> {
            Usuario u = inv.getArgument(0);
            ReflectionTestUtils.setField(u, "id", u.getRol() == Rol.VECINO ? 1L : 2L);
            return u;
        });

        when(jornadaRepository.count()).thenReturn(0L);
        long[] nextId = {10L};
        when(jornadaRepository.save(any(Jornada.class))).thenAnswer(inv -> {
            Jornada j = inv.getArgument(0);
            ReflectionTestUtils.setField(j, "id", nextId[0]++);
            return j;
        });

        when(bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(1L)).thenReturn(List.of());
        when(bonoService.comprar("vecino@demo.es", TipoBono.VEINTE_BANOS))
                .thenReturn(new BonoResponse(
                        100L, 1L, TipoBono.VEINTE_BANOS, 20, 20,
                        LocalDate.of(2026, 7, 1), LocalDate.of(2026, 9, 29), EstadoBono.ACTIVO, 3500));
        when(bonoService.comprar("vecino@demo.es", TipoBono.DIEZ_BANOS))
                .thenReturn(new BonoResponse(
                        101L, 1L, TipoBono.DIEZ_BANOS, 10, 10,
                        LocalDate.of(2026, 7, 1), LocalDate.of(2026, 9, 29), EstadoBono.ACTIVO, 2000));

        when(reservaRepository.findByUsuarioIdOrderByCreadoEnDescIdDesc(1L)).thenReturn(List.of());

        DemoUsersSeeder seeder = new DemoUsersSeeder(
                usuarioRepository, passwordEncoder, jornadaRepository,
                bonoRepository, bonoService, reservaRepository, reservaService, FIXED_CLOCK);

        seeder.run(null);

        verify(usuarioRepository, times(2)).save(any(Usuario.class));
        verify(jornadaRepository, times(7)).save(any(Jornada.class));
        verify(bonoService).comprar("vecino@demo.es", TipoBono.VEINTE_BANOS);
        verify(bonoService).comprar("vecino@demo.es", TipoBono.DIEZ_BANOS);
        verify(reservaService).reservarVecino(
                eq("vecino@demo.es"),
                eq(new CrearReservaVecinoRequest(11L, 1, 100L)));
    }

    @Test
    void deberia_ser_idempotente_si_los_datos_demo_ya_existen() {
        UsuarioRepository usuarioRepository = mock(UsuarioRepository.class);
        PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
        JornadaRepository jornadaRepository = mock(JornadaRepository.class);
        BonoRepository bonoRepository = mock(BonoRepository.class);
        BonoService bonoService = mock(BonoService.class);
        ReservaRepository reservaRepository = mock(ReservaRepository.class);
        ReservaService reservaService = mock(ReservaService.class);

        Usuario vecino = new Usuario("Ana Vecina", "vecino@demo.es", "hash", Rol.VECINO);
        ReflectionTestUtils.setField(vecino, "id", 1L);
        Usuario taquillero = new Usuario("Luis Taquilla", "taquillero@demo.es", "hash", Rol.TAQUILLERO);
        ReflectionTestUtils.setField(taquillero, "id", 2L);

        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es")).thenReturn(Optional.of(vecino));
        when(usuarioRepository.findByEmailIgnoreCase("taquillero@demo.es")).thenReturn(Optional.of(taquillero));
        when(jornadaRepository.count()).thenReturn(7L);
        when(jornadaRepository.findByFechaBetweenOrderByFechaAsc(any(), any())).thenReturn(List.of(
                new Jornada(LocalDate.of(2026, 7, 1), LocalTime.of(10, 0), LocalTime.of(20, 30), 100)));

        Bono bonoExistente = mock(Bono.class);
        when(bonoExistente.getId()).thenReturn(100L);
        when(bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(1L))
                .thenReturn(List.of(bonoExistente));
        when(reservaRepository.findByUsuarioIdOrderByCreadoEnDescIdDesc(1L))
                .thenReturn(List.of(mock(Reserva.class)));

        DemoUsersSeeder seeder = new DemoUsersSeeder(
                usuarioRepository, passwordEncoder, jornadaRepository,
                bonoRepository, bonoService, reservaRepository, reservaService, FIXED_CLOCK);

        seeder.run(null);

        verify(usuarioRepository, never()).save(any());
        verify(jornadaRepository, never()).save(any());
        verify(bonoService, never()).comprar(any(), any());
        verify(reservaService, never()).reservarVecino(any(), any());
    }
}

