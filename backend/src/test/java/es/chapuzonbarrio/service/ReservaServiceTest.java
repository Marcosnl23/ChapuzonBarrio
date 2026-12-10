package es.chapuzonbarrio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import es.chapuzonbarrio.model.Bono;
import es.chapuzonbarrio.model.AsistentesTurnoResponse;
import es.chapuzonbarrio.model.CancelacionReservaResponse;
import es.chapuzonbarrio.model.CrearReservaVecinoRequest;
import es.chapuzonbarrio.model.CrearVentaTaquillaRequest;
import es.chapuzonbarrio.model.EstadoReserva;
import es.chapuzonbarrio.model.EstadoTurno;
import es.chapuzonbarrio.model.FranjaTurno;
import es.chapuzonbarrio.model.ModalidadPago;
import es.chapuzonbarrio.model.OrigenReserva;
import es.chapuzonbarrio.model.QrPayload;
import es.chapuzonbarrio.model.Reserva;
import es.chapuzonbarrio.model.ReservaResponse;
import es.chapuzonbarrio.model.Rol;
import es.chapuzonbarrio.model.TipoBono;
import es.chapuzonbarrio.model.Turno;
import es.chapuzonbarrio.model.Usuario;
import es.chapuzonbarrio.model.ValidacionQrResponse;
import es.chapuzonbarrio.model.ValidarQrRequest;
import es.chapuzonbarrio.repository.BonoRepository;
import es.chapuzonbarrio.repository.ReservaRepository;
import es.chapuzonbarrio.repository.TurnoRepository;
import es.chapuzonbarrio.repository.UsuarioRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.Test;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.Mock;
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
    private static final Long TURNO_ID = 1L;
    private static final Long BONO_ID = 3L;
    private static final Long RESERVA_ID = 42L;

    @Mock
    private ReservaRepository reservaRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private TurnoRepository turnoRepository;

    @Mock
    private BonoRepository bonoRepository;

    @Mock
    private TurnoService turnoService;

    @Mock
    private BonoService bonoService;

    @Mock
    private QrTokenService qrTokenService;

    private Usuario vecino;
    private Turno turno;

    @BeforeEach
    void setUp() {
        vecino = usuario(VECINO_ID, EMAIL_VECINO, Rol.VECINO);
        turno = turno(TURNO_ID, LocalDate.of(2026, 7, 15), LocalTime.of(10, 0));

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
        when(reservaRepository.existsByUsuarioIdAndTurnoIdAndEstado(
                VECINO_ID, TURNO_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));
        Bono bono = bono(BONO_ID, 10);
        when(bonoRepository.findById(BONO_ID)).thenReturn(Optional.of(bono));

        ReservaResponse respuesta = servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(TURNO_ID, 3, BONO_ID));

        assertThat(respuesta.id()).isEqualTo(RESERVA_ID);
        assertThat(respuesta.turnoId()).isEqualTo(TURNO_ID);
        assertThat(respuesta.usuarioId()).isEqualTo(VECINO_ID);
        assertThat(respuesta.bonoId()).isEqualTo(BONO_ID);
        assertThat(respuesta.origen()).isEqualTo(OrigenReserva.VECINO);
        assertThat(respuesta.modalidadPago()).isEqualTo(ModalidadPago.BONO);
        assertThat(respuesta.plazas()).isEqualTo(3);
        assertThat(respuesta.estado()).isEqualTo(EstadoReserva.ACTIVA);
        assertThat(respuesta.tokenQr()).isEqualTo("token-qr");
        assertThat(respuesta.fecha()).isEqualTo(FECHA);
        assertThat(respuesta.franja()).isEqualTo(FranjaTurno.MANANA);
        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(14, 0));
        assertThat(respuesta.emailVecino()).isEqualTo(EMAIL_VECINO);
        verify(turnoService).ocuparPlazas(TURNO_ID, 3);
        verify(bonoService).consumirUsos(BONO_ID, VECINO_ID, 3);
        verify(qrTokenService).generar(RESERVA_ID, TURNO_ID, FECHA, 3);
    }

    @Test
    void deberia_reservar_plazas_sin_bono_como_pagado_en_taquilla() {
        when(reservaRepository.existsByUsuarioIdAndTurnoIdAndEstado(
                VECINO_ID, TURNO_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        ReservaResponse respuesta = servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(TURNO_ID, 2, null));

        assertThat(respuesta.modalidadPago()).isEqualTo(ModalidadPago.PAGADO_TAQUILLA);
        assertThat(respuesta.bonoId()).isNull();
        verify(turnoService).ocuparPlazas(TURNO_ID, 2);
        verifyNoInteractions(bonoService, bonoRepository);
        verify(qrTokenService).generar(RESERVA_ID, TURNO_ID, FECHA, 2);
    }

    @Test
    void deberia_rechazar_segunda_reserva_activa_en_el_mismo_turno() {
        when(reservaRepository.existsByUsuarioIdAndTurnoIdAndEstado(
                VECINO_ID, TURNO_ID, EstadoReserva.ACTIVA)).thenReturn(true);

        assertThatThrownBy(() -> servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(TURNO_ID, 2, null)))
                .isInstanceOf(ConflictoReservaException.class)
                .hasMessageContaining("Ya tienes una reserva activa para este turno");
        verifyNoInteractions(turnoService, bonoService);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_propagar_el_fallo_del_bono_sin_persistir_la_reserva() {
        when(reservaRepository.existsByUsuarioIdAndTurnoIdAndEstado(
                VECINO_ID, TURNO_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));
        when(bonoService.consumirUsos(BONO_ID, VECINO_ID, 3))
                .thenThrow(new BonoCaducadoException("El bono ha caducado"));

        assertThatThrownBy(() -> servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(TURNO_ID, 3, BONO_ID)))
                .isInstanceOf(BonoCaducadoException.class);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_rechazar_reserva_si_el_turno_no_admite_ocupaciones() {
        when(reservaRepository.existsByUsuarioIdAndTurnoIdAndEstado(
                VECINO_ID, TURNO_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));
        when(turnoService.ocuparPlazas(TURNO_ID, 2))
                .thenThrow(new ConflictoAforoTurnoException("El turno está cerrado"));

        assertThatThrownBy(() -> servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(TURNO_ID, 2, null)))
                .isInstanceOf(ConflictoAforoTurnoException.class);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_listar_reservas_del_vecino_ordenadas() {
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        when(reservaRepository.findConDetalleByUsuarioId(VECINO_ID))
                .thenReturn(List.of(reserva));

        List<ReservaResponse> respuesta = servicio(CLOCK).listarVecino(EMAIL_VECINO);

        assertThat(respuesta).hasSize(1);
        assertThat(respuesta.get(0).id()).isEqualTo(RESERVA_ID);
        assertThat(respuesta.get(0).fecha()).isEqualTo(FECHA);
        assertThat(respuesta.get(0).franja()).isEqualTo(FranjaTurno.MANANA);
        assertThat(respuesta.get(0).horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.get(0).horaFin()).isEqualTo(LocalTime.of(14, 0));
        assertThat(respuesta.get(0).emailVecino()).isEqualTo(EMAIL_VECINO);
    }

    @Test
    void deberia_cancelar_con_reembolso_en_el_borde_exacto_de_dos_horas() {
        Bono bono = bono(BONO_ID, 7);
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, bono,
                ModalidadPago.BONO, 3);
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        CancelacionReservaResponse respuesta = servicio(CLOCK_DOS_HORAS_EXACTAS)
                .cancelarVecino(EMAIL_VECINO, RESERVA_ID);

        assertThat(respuesta.estado()).isEqualTo(EstadoReserva.CANCELADA);
        assertThat(respuesta.reembolsado()).isTrue();
        assertThat(reserva.getEstado()).isEqualTo(EstadoReserva.CANCELADA);
        verify(turnoService).liberarPlazas(TURNO_ID, 3);
        verify(bonoService).devolverUsos(BONO_ID, 3);
    }

    @Test
    void deberia_cancelar_sin_reembolso_con_menos_de_dos_horas() {
        Bono bono = bono(BONO_ID, 7);
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, bono,
                ModalidadPago.BONO, 3);
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        CancelacionReservaResponse respuesta = servicio(CLOCK_MENOS_DE_DOS_HORAS)
                .cancelarVecino(EMAIL_VECINO, RESERVA_ID);

        assertThat(respuesta.estado()).isEqualTo(EstadoReserva.CANCELADA);
        assertThat(respuesta.reembolsado()).isFalse();
        verifyNoInteractions(turnoService, bonoService);
        verify(reservaRepository).saveAndFlush(reserva);
    }

    @Test
    void deberia_rechazar_cancelacion_de_reserva_de_otro_usuario() {
        Usuario otro = usuario(99L, "otro@demo.es", Rol.VECINO);
        Reserva reserva = reserva(RESERVA_ID, turno, otro, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).cancelarVecino(EMAIL_VECINO, RESERVA_ID))
                .isInstanceOf(ReservaNoPerteneceAlUsuarioException.class);
        verifyNoInteractions(turnoService, bonoService);
    }

    @Test
    void deberia_rechazar_cancelacion_de_reserva_inexistente() {
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio(CLOCK).cancelarVecino(EMAIL_VECINO, RESERVA_ID))
                .isInstanceOf(ReservaNoEncontradaException.class);
    }

    @Test
    void deberia_rechazar_cancelacion_de_reserva_no_activa() {
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        reserva.marcarValidada(Instant.now(CLOCK));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK).cancelarVecino(EMAIL_VECINO, RESERVA_ID))
                .isInstanceOf(ConflictoReservaException.class);
        verifyNoInteractions(turnoService, bonoService);
    }

    @Test
    void deberia_vender_entradas_presenciales_en_taquilla() {
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        ReservaResponse respuesta = servicio(CLOCK).venderTaquilla(
                new CrearVentaTaquillaRequest(TURNO_ID, 2));

        assertThat(respuesta.id()).isEqualTo(RESERVA_ID);
        assertThat(respuesta.origen()).isEqualTo(OrigenReserva.TAQUILLA);
        assertThat(respuesta.modalidadPago()).isEqualTo(ModalidadPago.PAGADO_TAQUILLA);
        assertThat(respuesta.usuarioId()).isNull();
        assertThat(respuesta.bonoId()).isNull();
        assertThat(respuesta.tokenQr()).isEqualTo("token-qr");
        assertThat(respuesta.fecha()).isEqualTo(FECHA);
        assertThat(respuesta.franja()).isEqualTo(FranjaTurno.MANANA);
        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(14, 0));
        assertThat(respuesta.emailVecino()).isNull();
        verify(turnoService).ocuparPlazas(TURNO_ID, 2);
        verifyNoInteractions(bonoService, bonoRepository);
    }

    @Test
    void deberia_rechazar_venta_en_taquilla_si_el_turno_no_admite_ocupaciones() {
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));
        when(turnoService.ocuparPlazas(TURNO_ID, 2))
                .thenThrow(new ConflictoAforoTurnoException("No hay plazas libres"));

        assertThatThrownBy(() -> servicio(CLOCK).venderTaquilla(
                new CrearVentaTaquillaRequest(TURNO_ID, 2)))
                .isInstanceOf(ConflictoAforoTurnoException.class);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_validar_un_qr_autentico_y_marcar_la_reserva_como_validada() {
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 3);
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(RESERVA_ID, TURNO_ID, FECHA, 3));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        ValidacionQrResponse respuesta = servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-qr"));

        assertThat(respuesta.estado()).isEqualTo(EstadoReserva.VALIDADA);
        assertThat(respuesta.validadaEn()).isEqualTo(Instant.now(CLOCK));
        assertThat(respuesta.fecha()).isEqualTo(FECHA);
        assertThat(respuesta.franja()).isEqualTo(FranjaTurno.MANANA);
        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(14, 0));
        assertThat(respuesta.emailVecino()).isEqualTo(EMAIL_VECINO);
        assertThat(reserva.getEstado()).isEqualTo(EstadoReserva.VALIDADA);
        verify(reservaRepository).saveAndFlush(reserva);
    }

    @Test
    void deberia_rechazar_token_alterado_sin_consultar_la_base_de_datos() {
        when(qrTokenService.validar("token-alterado"))
                .thenThrow(new QrInvalidoException("La firma del token QR no es válida"));
        clearInvocations(reservaRepository);

        assertThatThrownBy(() -> servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-alterado")))
                .isInstanceOf(QrInvalidoException.class);
        verifyNoInteractions(reservaRepository);
    }

    @Test
    void deberia_rechazar_token_que_no_corresponde_a_la_reserva() {
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 3);
        reserva.asignarTokenQr("otro-token");
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(RESERVA_ID, TURNO_ID, FECHA, 3));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-qr")))
                .isInstanceOf(QrInvalidoException.class);
    }

    @Test
    void deberia_rechazar_la_revalidacion_de_un_qr_ya_validado() {
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 3);
        reserva.marcarValidada(Instant.now(CLOCK));
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(RESERVA_ID, TURNO_ID, FECHA, 3));
        when(reservaRepository.findById(RESERVA_ID)).thenReturn(Optional.of(reserva));

        assertThatThrownBy(() -> servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-qr")))
                .isInstanceOf(ConflictoReservaException.class);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_permitir_validar_y_cancelar_con_el_turno_cerrado() {
        Turno cerrado = turno(TURNO_ID, FECHA, LocalTime.of(10, 0));
        cerrado.cambiarEstado(EstadoTurno.CERRADO);
        Reserva aValidar = reserva(1L, cerrado, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        aValidar.asignarTokenQr("token-qr");
        Reserva aCancelar = reserva(2L, cerrado, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        when(qrTokenService.validar("token-qr"))
                .thenReturn(new QrPayload(1L, TURNO_ID, FECHA, 2));
        when(reservaRepository.findById(1L)).thenReturn(Optional.of(aValidar));
        when(reservaRepository.findById(2L)).thenReturn(Optional.of(aCancelar));

        ValidacionQrResponse validacion = servicio(CLOCK)
                .validarAcceso(new ValidarQrRequest("token-qr"));
        CancelacionReservaResponse cancelacion = servicio(CLOCK_DOS_HORAS_EXACTAS)
                .cancelarVecino(EMAIL_VECINO, 2L);

        assertThat(validacion.estado()).isEqualTo(EstadoReserva.VALIDADA);
        assertThat(cancelacion.estado()).isEqualTo(EstadoReserva.CANCELADA);
        assertThat(cancelacion.reembolsado()).isTrue();
        verify(turnoService).liberarPlazas(TURNO_ID, 2);
    }

    @Test
    void deberia_rechazar_reserva_en_un_turno_ya_finalizado() {
        when(reservaRepository.existsByUsuarioIdAndTurnoIdAndEstado(
                VECINO_ID, TURNO_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        Turno finalizado = turno(TURNO_ID, FECHA, LocalTime.of(3, 0));
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(finalizado));

        assertThatThrownBy(() -> servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(TURNO_ID, 2, null)))
                .isInstanceOf(ConflictoAforoTurnoException.class)
                .hasMessageContaining("El turno ya ha finalizado");
        verifyNoInteractions(turnoService, bonoService);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_rechazar_venta_en_un_turno_ya_finalizado() {
        Turno finalizado = turno(TURNO_ID, FECHA, LocalTime.of(3, 0));
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(finalizado));

        assertThatThrownBy(() -> servicio(CLOCK).venderTaquilla(
                new CrearVentaTaquillaRequest(TURNO_ID, 2)))
                .isInstanceOf(ConflictoAforoTurnoException.class)
                .hasMessageContaining("El turno ya ha finalizado");
        verifyNoInteractions(turnoService);
        verify(reservaRepository, never()).save(any(Reserva.class));
    }

    @Test
    void deberia_reservar_con_bono_automatico_fefo_cuando_no_se_indica_bono() {
        when(reservaRepository.existsByUsuarioIdAndTurnoIdAndEstado(
                VECINO_ID, TURNO_ID, EstadoReserva.ACTIVA)).thenReturn(false);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));
        Bono bonoFefo = bono(BONO_ID, 10);
        when(bonoService.consumirUsosAutomaticoFefo(VECINO_ID, 2)).thenReturn(bonoFefo);

        ReservaResponse respuesta = servicio(CLOCK).reservarVecino(
                EMAIL_VECINO, new CrearReservaVecinoRequest(TURNO_ID, 2, null, true));

        assertThat(respuesta.modalidadPago()).isEqualTo(ModalidadPago.BONO);
        assertThat(respuesta.bonoId()).isEqualTo(BONO_ID);
        verify(bonoService).consumirUsosAutomaticoFefo(VECINO_ID, 2);
        verify(bonoService, never()).consumirUsos(anyLong(), anyLong(), anyInt());
    }

    @Test
    void deberia_listar_asistentes_del_turno_calculando_totales() {
        Reserva activa = reserva(1L, turno, vecino, null,
                ModalidadPago.PAGADO_TAQUILLA, 2);
        Bono bono = bono(BONO_ID, 5);
        Reserva validada = reserva(2L, turno, vecino, bono, ModalidadPago.BONO, 1);
        validada.marcarValidada(Instant.now(CLOCK));
        Reserva taquilla = new Reserva(
                turno, null, null, OrigenReserva.TAQUILLA,
                ModalidadPago.PAGADO_TAQUILLA, 3);
        ReflectionTestUtils.setField(taquilla, "id", 3L);
        ReflectionTestUtils.setField(turno, "plazasOcupadas", 6);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));
        when(reservaRepository.findAsistentesPorTurnoId(TURNO_ID))
                .thenReturn(List.of(activa, validada, taquilla));

        AsistentesTurnoResponse respuesta = servicio(CLOCK).listarAsistentesTurno(TURNO_ID);

        assertThat(respuesta.turnoId()).isEqualTo(TURNO_ID);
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
    void deberia_rechazar_listado_de_asistentes_de_turno_inexistente() {
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio(CLOCK).listarAsistentesTurno(TURNO_ID))
                .isInstanceOf(TurnoNoEncontradoException.class);
    }

    @Test
    void deberia_validar_una_reserva_por_contingencia_sin_qr() {
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, null,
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
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, null,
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
        Reserva reserva = reserva(RESERVA_ID, turno, vecino, null,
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

    private ReservaService servicio(Clock clock) {
        return new ReservaService(
                reservaRepository,
                usuarioRepository,
                turnoRepository,
                bonoRepository,
                turnoService,
                bonoService,
                qrTokenService,
                clock);
    }

    private Usuario usuario(Long id, String email, Rol rol) {
        Usuario usuario = new Usuario("Usuario Prueba", email, "$2a$10$hash", rol);
        ReflectionTestUtils.setField(usuario, "id", id);
        return usuario;
    }

    private Turno turno(Long id, LocalDate fecha, LocalTime horaInicio) {
        Turno turno = new Turno(
                fecha, FranjaTurno.MANANA, horaInicio, horaInicio.plusHours(4), 100);
        ReflectionTestUtils.setField(turno, "id", id);
        return turno;
    }

    private Bono bono(Long id, int usosRestantes) {
        Bono bono = new Bono(vecino, TipoBono.DIEZ_BANOS, HOY.minusDays(5), HOY.plusDays(10));
        ReflectionTestUtils.setField(bono, "id", id);
        ReflectionTestUtils.setField(bono, "usosRestantes", usosRestantes);
        return bono;
    }

    private Reserva reserva(
            Long id,
            Turno turno,
            Usuario usuario,
            Bono bono,
            ModalidadPago modalidadPago,
            int plazas) {
        Reserva reserva = new Reserva(
                turno, usuario, bono, OrigenReserva.VECINO, modalidadPago, plazas);
        ReflectionTestUtils.setField(reserva, "id", id);
        reserva.asignarTokenQr("token-qr");
        return reserva;
    }
}
