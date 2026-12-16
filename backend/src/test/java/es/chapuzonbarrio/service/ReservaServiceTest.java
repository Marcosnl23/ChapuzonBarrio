package es.chapuzonbarrio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import es.chapuzonbarrio.model.AsistentesJornadaResponse;
import es.chapuzonbarrio.model.Bono;
import es.chapuzonbarrio.model.CancelacionReservaResponse;
import es.chapuzonbarrio.model.CrearReservaVecinoRequest;
import es.chapuzonbarrio.model.CrearVentaTaquillaRequest;
import es.chapuzonbarrio.model.EstadoJornada;
import es.chapuzonbarrio.model.EstadoReserva;
import es.chapuzonbarrio.model.Jornada;
import es.chapuzonbarrio.model.ModalidadPago;
import es.chapuzonbarrio.model.OrigenReserva;
import es.chapuzonbarrio.model.QrPayload;
import es.chapuzonbarrio.model.Reserva;
import es.chapuzonbarrio.model.ReservaResponse;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.model.ValidacionQrResponse;
import es.chapuzonbarrio.model.ValidarQrRequest;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ReservaServiceTest {

    private static final String EMAIL_VECINO = "vecino@demo.es";
    private static final ZoneOffset ZONA = ZoneOffset.UTC;
    private static final Clock CLOCK =
            Clock.fixed(Instant.parse("2026-07-15T09:00:00Z"), ZONA);
    private static final Clock CLOCK_DOS_HORAS_EXACTAS =
            Clock.fixed(Instant.parse("2026-07-15T08:00:00Z"), ZONA);
    private static final Clock CLOCK_MENOS_DE_DOS_HORAS =
            Clock.fixed(Instant.parse("2026-07-15T08:00:01Z"), ZONA);
    private static final LocalDate FECHA = LocalDate.of(2026, 7, 15);
    private static final LocalDate HOY = LocalDate.of(2026, 7, 15);
    private static final Long VECINO_ID = 7L;
    private static final Long JORNADA_ID = 1L;
    private static final Long BONO_ID = 3L;
    private static final Long RESERVA_ID = 42L;

    @Mock
    private ReservaRepository reservaRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private JornadaRepository jornadaRepository;

    @Mock
    private BonoRepository bonoRepository;

    @Mock
    private JornadaService jornadaService;

    @Mock
    private BonoService bonoService;

    @Mock
    private QrTokenService qrTokenService;

    private Usuario vecino;
    private Jornada jornada;

    @BeforeEach
    void setUp() {
        vecino = usuario(VECINO_ID, EMAIL_VECINO, Rol.VECINO);
        jornada = jornada(JORNADA_ID, FECHA);

        when(usuarioRepository.findByEmailIgnoreCase(EMAIL_VECINO))
                .thenReturn(Optional.of(vecino));
        when(reservaRepository.save(any(Reserva.class)))
                .thenAnswer(invocation -> {
                    Reserva reserva = invocation.getArgument(0);
                    if (reserva.getId() == null) {
                        ReflectionTestUtils.setField(reserva, "id", RESERVA_ID);
                    }
                    return reserva;
                });
        when(qrTokenService.generar(anyLong(), anyLong(), any(LocalDate.class), anyInt()))
                .thenReturn("token-qr");
    }

    @Test
    void deberia_reservar_plazas_con_bono_y_generar_token_qr() {
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));
        Bono bono = bono(BONO_ID, 10);
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        ReservaResponse respuesta = servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 3, BONO_ID));

        assertThat(respuesta.id()).isEqualTo(RESERVA_ID);
        assertThat(respuesta.jornadaId()).isEqualTo(JORNADA_ID);
        assertThat(respuesta.usuarioId()).isEqualTo(VECINO_ID);
        assertThat(respuesta.bonoId()).isEqualTo(BONO_ID);
        assertThat(respuesta.origen()).isEqualTo(OrigenReserva.VECINO);
        assertThat(respuesta.modalidadPago()).isEqualTo(ModalidadPago.BONO);
        assertThat(respuesta.plazas()).isEqualTo(3);
        assertThat(respuesta.estado()).isEqualTo(EstadoReserva.ACTIVA);
        assertThat(respuesta.tokenQr()).isEqualTo("token-qr");
        assertThat(respuesta.fecha()).isEqualTo(FECHA);
        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(20, 30));
        assertThat(respuesta.emailVecino()).isEqualTo(EMAIL_VECINO);
        verify(jornadaService).ocuparPlazas(JORNADA_ID, 3);
        verify(bonoService).consumirUsos(BONO_ID, VECINO_ID, 3);
        verify(qrTokenService).generar(RESERVA_ID, JORNADA_ID, FECHA, 3);
    }

    @Test
    void deberia_reservar_plazas_sin_bono_como_pagado_en_taquilla() {
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        ReservaResponse respuesta = servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 2, null));

        assertThat(respuesta.modalidadPago()).isEqualTo(ModalidadPago.PAGADO_TAQUILLA);
        assertThat(respuesta.bonoId()).isNull();
        verify(jornadaService).ocuparPlazas(JORNADA_ID, 2);
        verifyNoInteractions(bonoService, bonoRepository);
        verify(qrTokenService).generar(RESERVA_ID, JORNADA_ID, FECHA, 2);
    }

    @Test
    void deberia_rechazar_segunda_reserva_activa_en_la_misma_jornada() {
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(true);

        assertThatThrownBy(() -> servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 2, null)))
                .isInstanceOf(ConflictoReservaException.class)
                .hasMessageContaining("Ya tienes una reserva activa para esta jornada");
        verifyNoInteractions(jornadaService, bonoService);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_propagar_el_fallo_del_bono_sin_persistir_la_reserva() {
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));
        when(bonoService.consumirUsos(BONO_ID, VECINO_ID, 3))
                .thenThrow(new BonoCaducadoException("El bono ha caducado"));

        assertThatThrownBy(() -> servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 3, BONO_ID)))
                .isInstanceOf(BonoCaducadoException.class);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_rechazar_reserva_si_la_jornada_no_admite_ocupaciones() {
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));
        when(jornadaService.ocuparPlazas(JORNADA_ID, 2))
                .thenThrow(new ConflictoAforoJornadaException("La jornada estÃ¡ cerrada"));

        assertThatThrownBy(() -> servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 2, null)))
                .isInstanceOf(ConflictoAforoJornadaException.class);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_listar_reservas_del_vecino_ordenadas() {
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        when(reservaRepository.findConDetalleByUsuarioId(VECINO_ID))
                .thenReturn(List.of(reserva));

        List<ReservaResponse> respuesta = servicio(CLOCK).listarVecino(EMAIL_VECINO);

        assertThat(respuesta).hasSize(1);
        assertThat(respuesta.get(0).id()).isEqualTo(RESERVA_ID);
        assertThat(respuesta.get(0).fecha()).isEqualTo(FECHA);
        assertThat(respuesta.get(0).horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.get(0).horaFin()).isEqualTo(LocalTime.of(20, 30));
        assertThat(respuesta.get(0).emailVecino()).isEqualTo(EMAIL_VECINO);
    }

    @Test
    void deberia_cancelar_con_reembolso_en_el_borde_exacto_de_dos_horas() {
        Bono bono = bono(BONO_ID, 7);
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, bono,
                ModalidadPago.BONO, 3);
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        CancelacionReservaResponse respuesta = servicio(CLOCK_DOS_HORAS_EXACTAS)
                .cancelarVecino(EMAIL_VECINO, RESERVA_ID);

        assertThat(respuesta.estado()).isEqualTo(EstadoReserva.CANCELADA);
        assertThat(respuesta.reembolsado()).isTrue();
        assertThat(reserva.getEstado()).isEqualTo(EstadoReserva.CANCELADA);
        verify(jornadaService).liberarPlazas(JORNADA_ID, 3);
        verify(bonoService).devolverUsos(BONO_ID, 3);
    }

    @Test
    void deberia_cancelar_sin_reembolso_con_menos_de_dos_horas() {
        Bono bono = bono(BONO_ID, 7);
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, bono,
                ModalidadPago.BONO, 3);
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        CancelacionReservaResponse respuesta = servicio(CLOCK_MENOS_DE_DOS_HORAS)
                .cancelarVecino(EMAIL_VECINO, RESERVA_ID);

        assertThat(respuesta.estado()).isEqualTo(EstadoReserva.CANCELADA);
        assertThat(respuesta.reembolsado()).isFalse();
        verifyNoInteractions(jornadaService, bonoService);
        verify(reservaRepository).saveAndFlush(reserva);
    }

    @Test
    void deberia_rechazar_cancelacion_de_reserva_de_otro_usuario() {
        Usuario otro = usuario(99L, "otro@demo.es", Rol.VECINO);
        Reserva reserva = reserva(RESERVA_ID, jornada, otro, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).cancelarVecino(EMAIL_VECINO, RESERVA_ID))
                .isInstanceOf(ReservaNoPerteneceAlUsuarioException.class);
        verifyNoInteractions(jornadaService, bonoService);
    }

    @Test
    void deberia_rechazar_cancelacion_de_reserva_inexistente() {
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio(CLOCK).cancelarVecino(EMAIL_VECINO, RESERVA_ID))
                .isInstanceOf(ReservaNoEncontradaException.class);
    }

    @Test
    void deberia_rechazar_cancelacion_de_reserva_no_activa() {
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        reserva.marcarValidada(Instant.now(CLOCK));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).cancelarVecino(EMAIL_VECINO, RESERVA_ID))
                .isInstanceOf(ConflictoReservaException.class);
        verifyNoInteractions(jornadaService, bonoService);
    }

    @Test
    void deberia_vender_entradas_presenciales_en_taquilla() {
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        ReservaResponse respuesta = servicio(CLOCK).venderTaquilla(
                new CrearVentaTaquillaRequest(JORNADA_ID, 2));

        assertThat(respuesta.id()).isEqualTo(RESERVA_ID);
        assertThat(respuesta.origen()).isEqualTo(OrigenReserva.TAQUILLA);
        assertThat(respuesta.modalidadPago()).isEqualTo(ModalidadPago.PAGADO_TAQUILLA);
        assertThat(respuesta.usuarioId()).isNull();
        assertThat(respuesta.bonoId()).isNull();
        assertThat(respuesta.tokenQr()).isEqualTo("token-qr");
        assertThat(respuesta.fecha()).isEqualTo(FECHA);
        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(20, 30));
        assertThat(respuesta.emailVecino()).isNull();
        verify(jornadaService).ocuparPlazas(JORNADA_ID, 2);
        verifyNoInteractions(bonoService, bonoRepository);
    }

    @Test
    void deberia_guardar_importe_entre_semana_en_venta_de_taquilla() {
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        ReservaResponse respuesta = servicio(CLOCK).venderTaquilla(
                new CrearVentaTaquillaRequest(JORNADA_ID, 3));

        assertThat(respuesta.importeCentimos()).isEqualTo(900);
    }

    @Test
    void deberia_guardar_importe_fin_de_semana_en_venta_de_taquilla() {
        Jornada sabado = jornada(JORNADA_ID, LocalDate.of(2026, 7, 18));
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(sabado));

        ReservaResponse respuesta = servicio(CLOCK).venderTaquilla(
                new CrearVentaTaquillaRequest(JORNADA_ID, 2));

        assertThat(respuesta.importeCentimos()).isEqualTo(900);
    }

    @Test
    void deberia_guardar_importe_fin_de_semana_en_reserva_pagada_en_taquilla() {
        Jornada domingo = jornada(JORNADA_ID, LocalDate.of(2026, 7, 19));
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(domingo));

        ReservaResponse respuesta = servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 4, null));

        assertThat(respuesta.importeCentimos()).isEqualTo(1800);
    }

    @Test
    void deberia_guardar_importe_entre_semana_en_reserva_pagada_en_taquilla() {
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        ReservaResponse respuesta = servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 2, null));

        assertThat(respuesta.importeCentimos()).isEqualTo(600);
    }

    @Test
    void deberia_guardar_importe_cero_en_reserva_con_bono() {
        Jornada sabado = jornada(JORNADA_ID, LocalDate.of(2026, 7, 18));
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(sabado));
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono(BONO_ID, 10)));

        ReservaResponse respuesta = servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 3, BONO_ID));

        assertThat(respuesta.importeCentimos()).isZero();
        verify(bonoService).consumirUsos(BONO_ID, VECINO_ID, 3);
    }

    @Test
    void deberia_rechazar_venta_en_taquilla_si_la_jornada_no_admite_ocupaciones() {
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));
        when(jornadaService.ocuparPlazas(JORNADA_ID, 2))
                .thenThrow(new ConflictoAforoJornadaException("No hay plazas libres"));

        assertThatThrownBy(() -> servicio(CLOCK).venderTaquilla(
                new CrearVentaTaquillaRequest(JORNADA_ID, 2)))
                .isInstanceOf(ConflictoAforoJornadaException.class);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_validar_un_qr_autentico_y_marcar_la_reserva_como_validada() {
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 3);
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(RESERVA_ID, JORNADA_ID, FECHA, 3));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        ValidacionQrResponse respuesta = servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-qr"));

        assertThat(respuesta.estado()).isEqualTo(EstadoReserva.VALIDADA);
        assertThat(respuesta.validadaEn()).isEqualTo(Instant.now(CLOCK));
        assertThat(respuesta.fecha()).isEqualTo(FECHA);
        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(20, 30));
        assertThat(respuesta.emailVecino()).isEqualTo(EMAIL_VECINO);
        assertThat(reserva.getEstado()).isEqualTo(EstadoReserva.VALIDADA);
        verify(reservaRepository).saveAndFlush(reserva);
    }

    @Test
    void deberia_rechazar_token_alterado_sin_consultar_la_base_de_datos() {
        when(qrTokenService.validar("token-alterado"))
                .thenThrow(new QrInvalidoException("La firma del token QR no es vÃ¡lida"));
        clearInvocations(reservaRepository);

        assertThatThrownBy(() -> servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-alterado")))
                .isInstanceOf(QrInvalidoException.class);
        verifyNoInteractions(reservaRepository);
    }

    @Test
    void deberia_rechazar_token_que_no_corresponde_a_la_reserva() {
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 3);
        reserva.asignarTokenQr("otro-token");
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(RESERVA_ID, JORNADA_ID, FECHA, 3));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-qr")))
                .isInstanceOf(QrInvalidoException.class);
    }

    @Test
    void deberia_rechazar_la_revalidacion_de_un_qr_ya_validado() {
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 3);
        reserva.marcarValidada(Instant.now(CLOCK));
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(RESERVA_ID, JORNADA_ID, FECHA, 3));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-qr")))
                .isInstanceOf(ConflictoReservaException.class);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_permitir_validar_y_cancelar_con_la_jornada_cerrada() {
        Jornada cerrada = jornada(JORNADA_ID, FECHA);
        cerrada.cambiarEstado(EstadoJornada.CERRADO);
        Reserva aValidar = reserva(1L, cerrada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        aValidar.asignarTokenQr("token-qr");
        Reserva aCancelar = reserva(2L, cerrada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(1L, JORNADA_ID, FECHA, 2));
        when(reservaRepository.findById(1L)).thenReturn(Optional.of(aValidar));
        when(reservaRepository.findById(2L)).thenReturn(Optional.of(aCancelar));

        ValidacionQrResponse validacion = servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-qr"));
        CancelacionReservaResponse cancelacion = servicio(CLOCK_DOS_HORAS_EXACTAS)
                .cancelarVecino(EMAIL_VECINO, 2L);

        assertThat(validacion.estado()).isEqualTo(EstadoReserva.VALIDADA);
        assertThat(cancelacion.estado()).isEqualTo(EstadoReserva.CANCELADA);
        assertThat(cancelacion.reembolsado()).isTrue();
        verify(jornadaService).liberarPlazas(JORNADA_ID, 2);
    }

    @Test
    void deberia_rechazar_reserva_en_una_jornada_ya_finalizada() {
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        Jornada finalizada = jornada(JORNADA_ID, FECHA, LocalTime.of(3, 0), LocalTime.of(4, 0));
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(finalizada));

        assertThatThrownBy(() -> servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 2, null)))
                .isInstanceOf(ConflictoAforoJornadaException.class)
                .hasMessageContaining("La jornada ya ha finalizado");
        verifyNoInteractions(jornadaService, bonoService);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_rechazar_venta_en_una_jornada_ya_finalizada() {
        Jornada finalizada = jornada(JORNADA_ID, FECHA, LocalTime.of(3, 0), LocalTime.of(4, 0));
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(finalizada));

        assertThatThrownBy(() -> servicio(CLOCK).venderTaquilla(
                new CrearVentaTaquillaRequest(JORNADA_ID, 2)))
                .isInstanceOf(ConflictoAforoJornadaException.class)
                .hasMessageContaining("La jornada ya ha finalizado");
        verifyNoInteractions(jornadaService);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_reservar_con_bono_automatico_fefo_cuando_no_se_indica_bono() {
        when(reservaRepository.existsByUsuarioIdAndJornadaIdAndEstado(
                VECINO_ID, JORNADA_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));
        Bono bonoFefo = bono(BONO_ID, 10);
        when(bonoService.consumirUsosAutomaticoFefo(VECINO_ID, 2)).thenReturn(bonoFefo);

        ReservaResponse respuesta = servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(JORNADA_ID, 2, null, true));

        assertThat(respuesta.modalidadPago()).isEqualTo(ModalidadPago.BONO);
        assertThat(respuesta.bonoId()).isEqualTo(BONO_ID);
        verify(bonoService).consumirUsosAutomaticoFefo(VECINO_ID, 2);
        verify(bonoService, never()).consumirUsos(anyLong(), anyLong(), anyInt());
    }

    @Test
    void deberia_listar_asistentes_de_la_jornada_calculando_totales() {
        Reserva activa = reserva(1L, jornada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        Bono bono = bono(BONO_ID, 5);
        Reserva validada = reserva(2L, jornada, vecino, bono, ModalidadPago.BONO, 1);
        validada.marcarValidada(Instant.now(CLOCK));
        Reserva taquilla = new Reserva(
                jornada, null, null, OrigenReserva.TAQUILLA,
                ModalidadPago.PAGADO_TAQUILLA, 3, 900);
        ReflectionTestUtils.setField(taquilla, "id", 3L);
        ReflectionTestUtils.setField(jornada, "plazasOcupadas", 6);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));
        when(reservaRepository.findAsistentesPorJornadaId(JORNADA_ID))
                .thenReturn(List.of(activa, validada, taquilla));

        AsistentesJornadaResponse respuesta = servicio(CLOCK)
                .listarAsistentesJornada(JORNADA_ID);

        assertThat(respuesta.jornadaId()).isEqualTo(JORNADA_ID);
        assertThat(respuesta.aforoMaximo()).isEqualTo(100);
        assertThat(respuesta.plazasOcupadas()).isEqualTo(6);
        assertThat(respuesta.plazasLibres()).isEqualTo(94);
        assertThat(respuesta.plazasYaValidadas()).isEqualTo(1);
        assertThat(respuesta.plazasPendientesLlegar()).isEqualTo(5);
        assertThat(respuesta.plazasVentaTaquilla()).isEqualTo(3);
        assertThat(respuesta.reservas()).hasSize(3);
        assertThat(respuesta.reservas().get(0).emailVecino()).isEqualTo(EMAIL_VECINO);
        assertThat(respuesta.reservas().get(0).nombreVecino()).isEqualTo("Usuario Prueba");
        assertThat(respuesta.reservas().get(2).origen()).isEqualTo(OrigenReserva.TAQUILLA);
        assertThat(respuesta.reservas().get(2).emailVecino()).isNull();
        assertThat(respuesta.reservas().get(2).nombreVecino()).isNull();
    }

    @Test
    void deberia_rechazar_listado_de_asistentes_de_jornada_inexistente() {
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio(CLOCK).listarAsistentesJornada(JORNADA_ID))
                .isInstanceOf(JornadaNoEncontradaException.class);
    }

    @Test
    void deberia_validar_una_reserva_por_contingencia_sin_qr() {
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        ValidacionQrResponse respuesta = servicio(CLOCK).validarContingencia(RESERVA_ID);

        assertThat(respuesta.reservaId()).isEqualTo(RESERVA_ID);
        assertThat(respuesta.estado()).isEqualTo(EstadoReserva.VALIDADA);
        assertThat(respuesta.validadaEn()).isEqualTo(Instant.now(CLOCK));
        assertThat(respuesta.fecha()).isEqualTo(FECHA);
        assertThat(respuesta.emailVecino()).isEqualTo(EMAIL_VECINO);
        assertThat(reserva.getEstado()).isEqualTo(EstadoReserva.VALIDADA);
        verify(reservaRepository).saveAndFlush(reserva);
    }

    @Test
    void deberia_rechazar_contingencia_de_una_reserva_ya_validada() {
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        reserva.marcarValidada(Instant.now(CLOCK));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).validarContingencia(RESERVA_ID))
                .isInstanceOf(ConflictoReservaException.class)
                .hasMessageContaining("ya fue validada o cancelada");
        verify(reservaRepository, never()).saveAndFlush(any(Reserva.class));
    }

    @Test
    void deberia_rechazar_contingencia_de_una_reserva_cancelada() {
        Reserva reserva = reserva(RESERVA_ID, jornada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        reserva.marcarCancelada(Instant.now(CLOCK));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).validarContingencia(RESERVA_ID))
                .isInstanceOf(ConflictoReservaException.class);
        verify(reservaRepository, never()).saveAndFlush(any(Reserva.class));
    }

    @Test
    void deberia_rechazar_contingencia_de_una_reserva_inexistente() {
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio(CLOCK).validarContingencia(RESERVA_ID))
                .isInstanceOf(ReservaNoEncontradaException.class);
    }

    @Test
    void deberia_rechazar_validacion_qr_de_jornada_pasada() {
        Jornada jornadaPasada = jornada(JORNADA_ID, FECHA.minusDays(1));
        Reserva reserva = reserva(RESERVA_ID, jornadaPasada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 1);
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(RESERVA_ID, JORNADA_ID, FECHA.minusDays(1), 1));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).validarAcceso(new ValidarQrRequest("token-qr")))
                .isInstanceOf(ConflictoReservaException.class)
                .hasMessageContaining("jornada pasada");
        verify(reservaRepository, never()).saveAndFlush(any(Reserva.class));
    }

    @Test
    void deberia_rechazar_validacion_qr_de_jornada_futura() {
        Jornada jornadaFutura = jornada(JORNADA_ID, FECHA.plusDays(1));
        Reserva reserva = reserva(RESERVA_ID, jornadaFutura, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 1);
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(RESERVA_ID, JORNADA_ID, FECHA.plusDays(1), 1));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).validarAcceso(new ValidarQrRequest("token-qr")))
                .isInstanceOf(ConflictoReservaException.class)
                .hasMessageContaining("jornada futura");
        verify(reservaRepository, never()).saveAndFlush(any(Reserva.class));
    }

    @Test
    void deberia_rechazar_contingencia_de_jornada_pasada() {
        Jornada jornadaPasada = jornada(JORNADA_ID, FECHA.minusDays(1));
        Reserva reserva = reserva(RESERVA_ID, jornadaPasada, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 1);
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).validarContingencia(RESERVA_ID))
                .isInstanceOf(ConflictoReservaException.class)
                .hasMessageContaining("jornada pasada");
        verify(reservaRepository, never()).saveAndFlush(any(Reserva.class));
    }

    @Test
    void deberia_rechazar_contingencia_de_jornada_futura() {
        Jornada jornadaFutura = jornada(JORNADA_ID, FECHA.plusDays(1));
        Reserva reserva = reserva(RESERVA_ID, jornadaFutura, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 1);
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).validarContingencia(RESERVA_ID))
                .isInstanceOf(ConflictoReservaException.class)
                .hasMessageContaining("jornada futura");
        verify(reservaRepository, never()).saveAndFlush(any(Reserva.class));
    }

    @Test
    void deberia_exportar_asistentes_de_jornada_en_csv_con_escapado_y_proteccion_formulas() {
        Usuario vecinoFormula = new Usuario("=CMD(\"calc\"), \"Ana\"", "ana@demo.es", "$2a$10$hash", Rol.VECINO);
        ReflectionTestUtils.setField(vecinoFormula, "id", 55L);
        Reserva reservaVecino = reserva(10L, jornada, vecinoFormula, null, ModalidadPago.BONO, 2);
        Reserva reservaTaquilla = new Reserva(
                jornada, null, null, OrigenReserva.TAQUILLA, ModalidadPago.PAGADO_TAQUILLA, 1, 300);
        ReflectionTestUtils.setField(reservaTaquilla, "id", 11L);

        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));
        when(reservaRepository.findAsistentesPorJornadaId(JORNADA_ID))
                .thenReturn(List.of(reservaVecino, reservaTaquilla));

        var export = servicio(CLOCK).exportarAsistentesJornadaCsv(JORNADA_ID);

        assertThat(export.fecha()).isEqualTo(FECHA);
        assertThat(export.contenido()).startsWith(
                "reserva_id,titular,email,plazas,estado,origen,modalidad_pago\r\n");
        assertThat(export.contenido()).contains(
                "10,\"'=CMD(\"\"calc\"\"), \"\"Ana\"\"\",ana@demo.es,2,ACTIVA,VECINO,BONO\r\n");
        assertThat(export.contenido()).contains(
                "11,Venta en taquilla,,1,ACTIVA,TAQUILLA,PAGADO_TAQUILLA\r\n");
    }

    @Test
    void deberia_rechazar_exportacion_csv_si_jornada_no_existe() {
        when(jornadaRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio(CLOCK).exportarAsistentesJornadaCsv(99L))
                .isInstanceOf(JornadaNoEncontradaException.class);
    }

    @Test
    void deberia_rechazar_exportacion_csv_si_jornada_no_tiene_asistentes() {
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));
        when(reservaRepository.findAsistentesPorJornadaId(JORNADA_ID)).thenReturn(List.of());

        assertThatThrownBy(() -> servicio(CLOCK).exportarAsistentesJornadaCsv(JORNADA_ID))
                .isInstanceOf(ConflictoReservaException.class)
                .hasMessageContaining("no tiene asistentes");
    }

    private ReservaService servicio(Clock clock) {
        return new ReservaService(
                reservaRepository,
                usuarioRepository,
                jornadaRepository,
                bonoRepository,
                jornadaService,
                bonoService,
                qrTokenService,
                clock);
    }

    private Usuario usuario(Long id, String email, Rol rol) {
        Usuario usuario = new Usuario("Usuario Prueba", email, "$2a$10$hash", rol);
        ReflectionTestUtils.setField(usuario, "id", id);
        return usuario;
    }

    private Jornada jornada(Long id, LocalDate fecha) {
        return jornada(id, fecha, LocalTime.of(10, 0), LocalTime.of(20, 30));
    }

    private Jornada jornada(
            Long id, LocalDate fecha, LocalTime horaInicio, LocalTime horaFin) {
        Jornada jornada = new Jornada(fecha, horaInicio, horaFin, 100);
        ReflectionTestUtils.setField(jornada, "id", id);
        return jornada;
    }

    private Bono bono(Long id, int usosRestantes) {
        Bono bono = new Bono(vecino, TipoBono.DIEZ_BANOS, HOY.minusDays(5), HOY.plusDays(10), 2000);
        ReflectionTestUtils.setField(bono, "id", id);
        ReflectionTestUtils.setField(bono, "usosRestantes", usosRestantes);
        return bono;
    }

    private Reserva reserva(
            Long id,
            Jornada jornada,
            Usuario usuario,
            Bono bono,
            ModalidadPago modalidadPago,
            int plazas) {
        Reserva reserva = new Reserva(
                jornada, usuario, bono, OrigenReserva.VECINO, modalidadPago, plazas,
                modalidadPago == ModalidadPago.BONO ? 0 : 300 * plazas);
        ReflectionTestUtils.setField(reserva, "id", id);
        reserva.asignarTokenQr("token-qr");
        return reserva;
    }
}

