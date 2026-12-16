package es.chapuzonbarrio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import es.chapuzonbarrio.model.Bono;
import es.chapuzonbarrio.model.BonoResponse;
import es.chapuzonbarrio.model.EstadoBono;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.repository.BonoRepository;
import es.chapuzonbarrio.repository.UsuarioRepository;
import es.chapuzonbarrio.security.BonoProperties;
import es.chapuzonbarrio.security.PreciosProperties;
import es.chapuzonbarrio.service.PrecioService;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.Test;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.Mock;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class BonoServiceTest {

    private static final Clock CLOCK =
            Clock.fixed(Instant.parse("2026-07-15T10:00:00Z"), ZoneOffset.UTC);
    private static final LocalDate HOY = LocalDate.of(2026, 7, 15);
    private static final Long VECINO_ID = 7L;
    private static final Long BONO_ID = 1L;

    @Mock
    private BonoRepository bonoRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    private BonoService bonoService;
    private Usuario vecino;

    @BeforeEach
    void setUp() {
        bonoService = new BonoService(
                bonoRepository,
                usuarioRepository,
                new BonoProperties(90),
                new PrecioService(new PreciosProperties()),
                CLOCK);
        vecino = usuario(VECINO_ID, "vecino@demo.es", Rol.VECINO);
    }

    @Test
    void deberia_comprar_bono_de_diez_banos_para_vecino() {
        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es"))
                .thenReturn(Optional.of(vecino));
        when(bonoRepository.save(any(Bono.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        BonoResponse respuesta = bonoService.comprar("vecino@demo.es", TipoBono.DIEZ_BANOS);

        assertThat(respuesta.usuarioId()).isEqualTo(VECINO_ID);
        assertThat(respuesta.tipo()).isEqualTo(TipoBono.DIEZ_BANOS);
        assertThat(respuesta.usosTotales()).isEqualTo(10);
        assertThat(respuesta.usosRestantes()).isEqualTo(10);
        assertThat(respuesta.fechaCompra()).isEqualTo(HOY);
        assertThat(respuesta.fechaCaducidad()).isEqualTo(HOY.plusDays(90));
        assertThat(respuesta.estado()).isEqualTo(EstadoBono.ACTIVO);
    }

    @Test
    void deberia_comprar_bono_de_veinte_banos_para_vecino() {
        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es"))
                .thenReturn(Optional.of(vecino));
        when(bonoRepository.save(any(Bono.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        BonoResponse respuesta = bonoService.comprar("vecino@demo.es", TipoBono.VEINTE_BANOS);

        assertThat(respuesta.tipo()).isEqualTo(TipoBono.VEINTE_BANOS);
        assertThat(respuesta.usosTotales()).isEqualTo(20);
        assertThat(respuesta.usosRestantes()).isEqualTo(20);
        assertThat(respuesta.fechaCaducidad()).isEqualTo(HOY.plusDays(90));
        assertThat(respuesta.estado()).isEqualTo(EstadoBono.ACTIVO);
    }

    @Test
    void deberia_emitir_bono_en_taquilla_a_vecino_existente() {
        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es"))
                .thenReturn(Optional.of(vecino));
        when(bonoRepository.save(any(Bono.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        BonoResponse respuesta =
                bonoService.emitirEnTaquilla("vecino@demo.es", TipoBono.VEINTE_BANOS);

        assertThat(respuesta.usuarioId()).isEqualTo(VECINO_ID);
        assertThat(respuesta.usosTotales()).isEqualTo(20);
        assertThat(respuesta.usosRestantes()).isEqualTo(20);
        assertThat(respuesta.estado()).isEqualTo(EstadoBono.ACTIVO);
    }

    @Test
    void deberia_rechazar_emision_de_bono_a_usuario_inexistente() {
        when(usuarioRepository.findByEmailIgnoreCase("nadie@demo.es"))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() ->
                bonoService.emitirEnTaquilla("nadie@demo.es", TipoBono.DIEZ_BANOS))
                .isInstanceOf(UsuarioBonoNoEncontradoException.class);
    }

    @Test
    void deberia_rechazar_emision_de_bono_a_usuario_no_vecino() {
        when(usuarioRepository.findByEmailIgnoreCase("taquillero@demo.es"))
                .thenReturn(Optional.of(usuario(2L, "taquillero@demo.es", Rol.TAQUILLERO)));

        assertThatThrownBy(() ->
                bonoService.emitirEnTaquilla("taquillero@demo.es", TipoBono.DIEZ_BANOS))
                .isInstanceOf(ConflictoBonoException.class);
    }

    @Test
    void deberia_listar_bonos_propios_calculando_estado_activo_agotado_y_caducado() {
        Bono activo = bono(1L, 5, HOY.plusDays(10));
        Bono agotado = bono(2L, 0, HOY.plusDays(10));
        Bono caducado = bono(3L, 4, HOY.minusDays(1));
        Bono bordeHoy = bono(4L, 2, HOY);
        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es"))
                .thenReturn(Optional.of(vecino));
        when(bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(VECINO_ID))
                .thenReturn(List.of(activo, agotado, caducado, bordeHoy));

        List<BonoResponse> respuesta = bonoService.listarPropios("vecino@demo.es");

        assertThat(respuesta).hasSize(4);
        assertThat(respuesta.get(0).estado()).isEqualTo(EstadoBono.ACTIVO);
        assertThat(respuesta.get(1).estado()).isEqualTo(EstadoBono.AGOTADO);
        assertThat(respuesta.get(2).estado()).isEqualTo(EstadoBono.CADUCADO);
        assertThat(respuesta.get(3).estado()).isEqualTo(EstadoBono.ACTIVO);
    }

    @Test
    void deberia_marcar_agotado_el_dia_exacto_de_caducidad_si_no_quedan_usos() {
        Bono agotadoEnBorde = bono(BONO_ID, 0, HOY);
        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es"))
                .thenReturn(Optional.of(vecino));
        when(bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(VECINO_ID))
                .thenReturn(List.of(agotadoEnBorde));

        List<BonoResponse> respuesta = bonoService.listarPropios("vecino@demo.es");

        assertThat(respuesta.get(0).estado()).isEqualTo(EstadoBono.AGOTADO);
    }

    @Test
    void deberia_rechazar_listado_de_bonos_de_usuario_no_vecino() {
        when(usuarioRepository.findByEmailIgnoreCase("taquillero@demo.es"))
                .thenReturn(Optional.of(usuario(2L, "taquillero@demo.es", Rol.TAQUILLERO)));

        assertThatThrownBy(() -> bonoService.listarVecino("taquillero@demo.es"))
                .isInstanceOf(ConflictoBonoException.class);
    }

    @Test
    void deberia_listar_bonos_de_vecino_para_taquillero() {
        when(usuarioRepository.findByEmailIgnoreCase("vecino@demo.es"))
                .thenReturn(Optional.of(vecino));
        when(bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(VECINO_ID))
                .thenReturn(List.of(bono(BONO_ID, 10, HOY.plusDays(30))));

        List<BonoResponse> respuesta = bonoService.listarVecino("vecino@demo.es");

        assertThat(respuesta).hasSize(1);
        assertThat(respuesta.get(0).usuarioId()).isEqualTo(VECINO_ID);
    }

    @Test
    void deberia_consumir_usos_de_bono_vigente_con_saldo_suficiente() {
        Bono bono = bono(BONO_ID, 10, HOY.plusDays(10));
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        BonoResponse respuesta = bonoService.consumirUsos(BONO_ID, VECINO_ID, 3);

        assertThat(respuesta.usosRestantes()).isEqualTo(7);
        assertThat(bono.getUsosRestantes()).isEqualTo(7);
    }

    @Test
    void deberia_permitir_consumir_usos_el_dia_exacto_de_caducidad() {
        Bono bono = bono(BONO_ID, 10, HOY);
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        BonoResponse respuesta = bonoService.consumirUsos(BONO_ID, VECINO_ID, 1);

        assertThat(respuesta.usosRestantes()).isEqualTo(9);
    }

    @Test
    void deberia_rechazar_consumo_en_bono_caducado_sin_modificar_saldo() {
        Bono bono = bono(BONO_ID, 10, HOY.minusDays(1));
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        assertThatThrownBy(() -> bonoService.consumirUsos(BONO_ID, VECINO_ID, 1))
                .isInstanceOf(BonoCaducadoException.class);
        assertThat(bono.getUsosRestantes()).isEqualTo(10);
    }

    @Test
    void deberia_rechazar_consumo_si_el_saldo_es_insuficiente() {
        Bono bono = bono(BONO_ID, 2, HOY.plusDays(10));
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        assertThatThrownBy(() -> bonoService.consumirUsos(BONO_ID, VECINO_ID, 3))
                .isInstanceOf(SaldoBonoInsuficienteException.class);
        assertThat(bono.getUsosRestantes()).isEqualTo(2);
    }

    @Test
    void deberia_rechazar_consumo_si_el_bono_es_de_otro_usuario() {
        Bono bono = bono(BONO_ID, 10, HOY.plusDays(10));
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        assertThatThrownBy(() -> bonoService.consumirUsos(BONO_ID, 99L, 1))
                .isInstanceOf(BonoNoPerteneceAlUsuarioException.class);
        assertThat(bono.getUsosRestantes()).isEqualTo(10);
    }

    @Test
    void deberia_rechazar_consumo_de_bono_inexistente() {
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> bonoService.consumirUsos(BONO_ID, VECINO_ID, 1))
                .isInstanceOf(BonoNoEncontradoException.class);
    }

    @Test
    void deberia_rechazar_consumo_con_cantidad_no_positiva() {
        assertThatThrownBy(() -> bonoService.consumirUsos(BONO_ID, VECINO_ID, 0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> bonoService.consumirUsos(BONO_ID, VECINO_ID, -2))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(bonoRepository);
    }

    @Test
    void deberia_devolver_usos_de_bono_con_saldo_disponible() {
        Bono bono = bono(BONO_ID, 7, HOY.plusDays(10));
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        BonoResponse respuesta = bonoService.devolverUsos(BONO_ID, 2);

        assertThat(respuesta.usosRestantes()).isEqualTo(9);
        assertThat(bono.getUsosRestantes()).isEqualTo(9);
    }

    @Test
    void deberia_permitir_devolver_usos_en_bono_caducado() {
        Bono bono = bono(BONO_ID, 5, HOY.minusDays(10));
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        BonoResponse respuesta = bonoService.devolverUsos(BONO_ID, 1);

        assertThat(respuesta.usosRestantes()).isEqualTo(6);
    }

    @Test
    void deberia_rechazar_devolucion_que_exceda_los_usos_totales() {
        Bono bono = bono(BONO_ID, 9, HOY.plusDays(10));
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        assertThatThrownBy(() -> bonoService.devolverUsos(BONO_ID, 2))
                .isInstanceOf(ConflictoBonoException.class);
        assertThat(bono.getUsosRestantes()).isEqualTo(9);
    }

    @Test
    void deberia_rechazar_devolucion_de_bono_inexistente() {
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> bonoService.devolverUsos(BONO_ID, 1))
                .isInstanceOf(BonoNoEncontradoException.class);
    }

    @Test
    void deberia_rechazar_devolucion_con_cantidad_no_positiva() {
        assertThatThrownBy(() -> bonoService.devolverUsos(BONO_ID, 0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> bonoService.devolverUsos(BONO_ID, -1))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(bonoRepository);
    }

    @Test
    void deberia_consumir_del_bono_que_caduca_antes_con_saldo_suficiente() {
        Bono caducaPronto = bono(1L, 4, HOY.plusDays(5));
        Bono caducaTarde = bono(2L, 10, HOY.plusDays(80));
        when(bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(VECINO_ID))
                .thenReturn(List.of(caducaPronto, caducaTarde));

        Bono elegido = bonoService.consumirUsosAutomaticoFefo(VECINO_ID, 2);

        assertThat(elegido.getId()).isEqualTo(1L);
        assertThat(caducaPronto.getUsosRestantes()).isEqualTo(2);
        assertThat(caducaTarde.getUsosRestantes()).isEqualTo(10);
    }

    @Test
    void deberia_aceptar_bono_con_usos_exactamente_iguales_a_las_plazas() {
        Bono justo = bono(1L, 2, HOY.plusDays(5));
        Bono amplio = bono(2L, 10, HOY.plusDays(80));
        when(bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(VECINO_ID))
                .thenReturn(List.of(justo, amplio));

        Bono elegido = bonoService.consumirUsosAutomaticoFefo(VECINO_ID, 2);

        assertThat(elegido.getId()).isEqualTo(1L);
        assertThat(justo.getUsosRestantes()).isZero();
        assertThat(amplio.getUsosRestantes()).isEqualTo(10);
    }

    @Test
    void deberia_omitir_bonos_caducados_o_sin_saldo_al_elegir_fefo() {
        Bono caducado = bono(1L, 10, HOY.minusDays(1));
        Bono sinSaldo = bono(2L, 1, HOY.plusDays(5));
        Bono valido = bono(3L, 5, HOY.plusDays(10));
        when(bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(VECINO_ID))
                .thenReturn(List.of(caducado, sinSaldo, valido));

        Bono elegido = bonoService.consumirUsosAutomaticoFefo(VECINO_ID, 2);

        assertThat(elegido.getId()).isEqualTo(3L);
        assertThat(valido.getUsosRestantes()).isEqualTo(3);
        assertThat(caducado.getUsosRestantes()).isEqualTo(10);
        assertThat(sinSaldo.getUsosRestantes()).isEqualTo(1);
    }

    @Test
    void deberia_rechazar_consumo_automatico_sin_bono_elegible() {
        when(bonoRepository.findByUsuarioIdOrderByFechaCaducidadAscIdAsc(VECINO_ID))
                .thenReturn(List.of(
                        bono(1L, 10, HOY.minusDays(1)),
                        bono(2L, 1, HOY.plusDays(10))));

        assertThatThrownBy(() -> bonoService.consumirUsosAutomaticoFefo(VECINO_ID, 2))
                .isInstanceOf(SaldoBonoInsuficienteException.class)
                .hasMessageContaining("No dispones de ningún bono activo");
    }

    @Test
    void deberia_rechazar_consumo_automatico_con_cantidad_no_positiva() {
        assertThatThrownBy(() -> bonoService.consumirUsosAutomaticoFefo(VECINO_ID, 0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> bonoService.consumirUsosAutomaticoFefo(VECINO_ID, -1))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(bonoRepository);
    }

    private Usuario usuario(Long id, String email, Rol rol) {
        Usuario usuario = new Usuario("Usuario Prueba", email, "$2a$10$hash", rol);
        ReflectionTestUtils.setField(usuario, "id", id);
        return usuario;
    }

    private Bono bono(Long id, int usosRestantes, LocalDate fechaCaducidad) {
        Bono bono = new Bono(
                vecino,
                usosRestantes > 10 ? TipoBono.VEINTE_BANOS : TipoBono.DIEZ_BANOS,
                HOY.minusDays(5),
                fechaCaducidad,
                usosRestantes > 10 ? 3500 : 2000);
        ReflectionTestUtils.setField(bono, "id", id);
        ReflectionTestUtils.setField(bono, "usosRestantes", usosRestantes);
        return bono;
    }
}

