package es.chapuzonbarrio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import es.chapuzonbarrio.model.CrearTurnoRequest;
import es.chapuzonbarrio.model.CrearTurnosLoteRequest;
import es.chapuzonbarrio.model.EstadoTurno;
import es.chapuzonbarrio.model.FranjaTurno;
import es.chapuzonbarrio.model.Turno;
import es.chapuzonbarrio.model.TurnoResponse;
import es.chapuzonbarrio.model.TurnosLoteResponse;
import es.chapuzonbarrio.repository.TurnoRepository;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.Mock;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class TurnoServiceTest {

    private static final LocalDate FECHA = LocalDate.of(2026, 7, 15);
    private static final Long TURNO_ID = 1L;

    @Mock
    private TurnoRepository turnoRepository;

    @InjectMocks
    private TurnoService turnoService;

    @Test
    void deberia_crear_turno_de_manana_con_horarios_por_defecto() {
        when(turnoRepository.existsByFechaAndFranja(FECHA, FranjaTurno.MANANA)).thenReturn(false);
        when(turnoRepository.save(any(Turno.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TurnoResponse respuesta = turnoService.crear(
                new CrearTurnoRequest(FECHA, FranjaTurno.MANANA, 100, null, null));

        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(14, 30));
        assertThat(respuesta.plazasOcupadas()).isZero();
        assertThat(respuesta.plazasLibres()).isEqualTo(100);
        assertThat(respuesta.estado()).isEqualTo(EstadoTurno.ABIERTO);
    }

    @Test
    void deberia_crear_turno_de_tarde_con_horarios_por_defecto() {
        when(turnoRepository.existsByFechaAndFranja(FECHA, FranjaTurno.TARDE)).thenReturn(false);
        when(turnoRepository.save(any(Turno.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TurnoResponse respuesta = turnoService.crear(
                new CrearTurnoRequest(FECHA, FranjaTurno.TARDE, 80, null, null));

        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(15, 30));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(20, 30));
        assertThat(respuesta.plazasLibres()).isEqualTo(80);
    }

    @Test
    void deberia_crear_turno_con_horarios_personalizados() {
        when(turnoRepository.existsByFechaAndFranja(FECHA, FranjaTurno.MANANA)).thenReturn(false);
        when(turnoRepository.save(any(Turno.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TurnoResponse respuesta = turnoService.crear(new CrearTurnoRequest(
                FECHA,
                FranjaTurno.MANANA,
                100,
                LocalTime.of(9, 30),
                LocalTime.of(14, 0)));

        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(9, 30));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(14, 0));
    }

    @Test
    void deberia_rechazar_creacion_con_solo_hora_inicio() {
        CrearTurnoRequest peticion = new CrearTurnoRequest(
                FECHA, FranjaTurno.MANANA, 100, LocalTime.of(9, 30), null);

        assertThatThrownBy(() -> turnoService.crear(peticion))
                .isInstanceOf(HorarioTurnoInvalidoException.class);
    }

    @Test
    void deberia_rechazar_creacion_con_solo_hora_fin() {
        CrearTurnoRequest peticion = new CrearTurnoRequest(
                FECHA, FranjaTurno.MANANA, 100, null, LocalTime.of(14, 30));

        assertThatThrownBy(() -> turnoService.crear(peticion))
                .isInstanceOf(HorarioTurnoInvalidoException.class);
    }

    @Test
    void deberia_rechazar_creacion_con_hora_fin_menor_o_igual_a_inicio() {
        CrearTurnoRequest finAnterior = new CrearTurnoRequest(
                FECHA, FranjaTurno.MANANA, 100, LocalTime.of(14, 0), LocalTime.of(13, 0));
        CrearTurnoRequest finIgual = new CrearTurnoRequest(
                FECHA, FranjaTurno.MANANA, 100, LocalTime.of(14, 0), LocalTime.of(14, 0));

        assertThatThrownBy(() -> turnoService.crear(finAnterior))
                .isInstanceOf(HorarioTurnoInvalidoException.class);
        assertThatThrownBy(() -> turnoService.crear(finIgual))
                .isInstanceOf(HorarioTurnoInvalidoException.class);
    }

    @Test
    void deberia_rechazar_turno_duplicado_para_la_misma_fecha_y_franja() {
        when(turnoRepository.existsByFechaAndFranja(FECHA, FranjaTurno.MANANA)).thenReturn(true);

        assertThatThrownBy(() -> turnoService.crear(
                new CrearTurnoRequest(FECHA, FranjaTurno.MANANA, 100, null, null)))
                .isInstanceOf(TurnoDuplicadoException.class);
    }

    @Test
    void deberia_actualizar_aforo_cuando_no_baja_de_plazas_ocupadas() {
        Turno turno = turnoExistente(100, 40, EstadoTurno.ABIERTO);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        TurnoResponse respuesta = turnoService.actualizarAforo(TURNO_ID, 120);

        assertThat(respuesta.aforoMaximo()).isEqualTo(120);
        assertThat(respuesta.plazasLibres()).isEqualTo(80);
    }

    @Test
    void deberia_rechazar_aforo_inferior_a_plazas_ocupadas_sin_modificarlo() {
        Turno turno = turnoExistente(100, 40, EstadoTurno.ABIERTO);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        assertThatThrownBy(() -> turnoService.actualizarAforo(TURNO_ID, 35))
                .isInstanceOf(ConflictoAforoTurnoException.class);
        assertThat(turno.getAforoMaximo()).isEqualTo(100);
    }

    @Test
    void deberia_cambiar_estado_del_turno() {
        Turno turno = turnoExistente(100, 40, EstadoTurno.ABIERTO);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        TurnoResponse respuesta = turnoService.cambiarEstado(TURNO_ID, EstadoTurno.CERRADO);

        assertThat(respuesta.estado()).isEqualTo(EstadoTurno.CERRADO);
    }

    @Test
    void deberia_ocupar_plazas_en_turno_abierto() {
        Turno turno = turnoExistente(10, 9, EstadoTurno.ABIERTO);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        TurnoResponse respuesta = turnoService.ocuparPlazas(TURNO_ID, 1);

        assertThat(respuesta.plazasOcupadas()).isEqualTo(10);
        assertThat(respuesta.plazasLibres()).isZero();
    }

    @Test
    void deberia_rechazar_ocupacion_en_turno_cerrado() {
        Turno turno = turnoExistente(10, 5, EstadoTurno.CERRADO);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        assertThatThrownBy(() -> turnoService.ocuparPlazas(TURNO_ID, 1))
                .isInstanceOf(ConflictoAforoTurnoException.class);
        assertThat(turno.getPlazasOcupadas()).isEqualTo(5);
    }

    @Test
    void deberia_rechazar_ocupacion_sin_plazas_suficientes() {
        Turno turno = turnoExistente(10, 10, EstadoTurno.ABIERTO);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        assertThatThrownBy(() -> turnoService.ocuparPlazas(TURNO_ID, 1))
                .isInstanceOf(ConflictoAforoTurnoException.class);
        assertThat(turno.getPlazasOcupadas()).isEqualTo(10);
    }

    @Test
    void deberia_rechazar_ocupacion_de_turno_inexistente() {
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> turnoService.ocuparPlazas(TURNO_ID, 1))
                .isInstanceOf(TurnoNoEncontradoException.class);
    }

    @Test
    void deberia_rechazar_ocupacion_con_cantidad_no_positiva() {
        assertThatThrownBy(() -> turnoService.ocuparPlazas(TURNO_ID, 0))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_liberar_plazas_en_turno_cerrado() {
        Turno turno = turnoExistente(10, 5, EstadoTurno.CERRADO);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        TurnoResponse respuesta = turnoService.liberarPlazas(TURNO_ID, 2);

        assertThat(respuesta.plazasOcupadas()).isEqualTo(3);
    }

    @Test
    void deberia_rechazar_liberacion_que_deje_plazas_negativas() {
        Turno turno = turnoExistente(10, 1, EstadoTurno.ABIERTO);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        assertThatThrownBy(() -> turnoService.liberarPlazas(TURNO_ID, 2))
                .isInstanceOf(ConflictoAforoTurnoException.class);
        assertThat(turno.getPlazasOcupadas()).isEqualTo(1);
    }

    @Test
    void deberia_rechazar_liberacion_de_turno_inexistente() {
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> turnoService.liberarPlazas(TURNO_ID, 1))
                .isInstanceOf(TurnoNoEncontradoException.class);
    }

    @Test
    void deberia_rechazar_liberacion_con_cantidad_no_positiva() {
        assertThatThrownBy(() -> turnoService.liberarPlazas(TURNO_ID, -1))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_obtener_un_turno_por_id() {
        Turno turno = turnoExistente(100, 40, EstadoTurno.ABIERTO);
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.of(turno));

        TurnoResponse respuesta = turnoService.obtenerPorId(TURNO_ID);

        assertThat(respuesta.id()).isEqualTo(TURNO_ID);
        assertThat(respuesta.fecha()).isEqualTo(FECHA);
        assertThat(respuesta.plazasLibres()).isEqualTo(60);
    }

    @Test
    void deberia_rechazar_obtener_un_turno_inexistente() {
        when(turnoRepository.findById(TURNO_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> turnoService.obtenerPorId(TURNO_ID))
                .isInstanceOf(TurnoNoEncontradoException.class);
    }

    @Test
    void deberia_crear_lote_de_turnos_omitiendo_los_ya_existentes() {
        when(turnoRepository.existsByFechaAndFranja(any(LocalDate.class), any(FranjaTurno.class)))
                .thenReturn(false);
        when(turnoRepository.existsByFechaAndFranja(FECHA.plusDays(1), FranjaTurno.TARDE))
                .thenReturn(true);
        when(turnoRepository.save(any(Turno.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        TurnosLoteResponse respuesta = turnoService.crearLote(new CrearTurnosLoteRequest(
                FECHA, FECHA.plusDays(2), 100, 80, null, null, null, null));

        assertThat(respuesta.totalCreados()).isEqualTo(5);
        assertThat(respuesta.totalOmitidos()).isEqualTo(1);
        assertThat(respuesta.creados()).hasSize(5);
        assertThat(respuesta.creados().get(0).franja()).isEqualTo(FranjaTurno.MANANA);
        assertThat(respuesta.creados().get(0).horaInicio()).isEqualTo(LocalTime.of(10, 0));
        assertThat(respuesta.creados().get(0).horaFin()).isEqualTo(LocalTime.of(14, 30));
        assertThat(respuesta.creados().get(1).franja()).isEqualTo(FranjaTurno.TARDE);
        assertThat(respuesta.creados().get(1).horaInicio()).isEqualTo(LocalTime.of(15, 30));
        assertThat(respuesta.creados().get(1).horaFin()).isEqualTo(LocalTime.of(20, 30));
    }

    @Test
    void deberia_crear_lote_con_horarios_personalizados() {
        when(turnoRepository.existsByFechaAndFranja(any(LocalDate.class), any(FranjaTurno.class)))
                .thenReturn(false);
        when(turnoRepository.save(any(Turno.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        TurnosLoteResponse respuesta = turnoService.crearLote(new CrearTurnosLoteRequest(
                FECHA,
                FECHA,
                100,
                80,
                LocalTime.of(9, 0),
                LocalTime.of(13, 0),
                LocalTime.of(16, 0),
                LocalTime.of(19, 0)));

        assertThat(respuesta.totalCreados()).isEqualTo(2);
        assertThat(respuesta.creados().get(0).horaInicio()).isEqualTo(LocalTime.of(9, 0));
        assertThat(respuesta.creados().get(0).horaFin()).isEqualTo(LocalTime.of(13, 0));
        assertThat(respuesta.creados().get(1).horaInicio()).isEqualTo(LocalTime.of(16, 0));
        assertThat(respuesta.creados().get(1).horaFin()).isEqualTo(LocalTime.of(19, 0));
    }

    @Test
    void deberia_rechazar_lote_con_rango_mayor_de_catorce_dias() {
        assertThatThrownBy(() -> turnoService.crearLote(new CrearTurnosLoteRequest(
                FECHA, FECHA.plusDays(14), 100, 80, null, null, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_rechazar_lote_con_fecha_hasta_anterior_a_la_fecha_desde() {
        assertThatThrownBy(() -> turnoService.crearLote(new CrearTurnosLoteRequest(
                FECHA, FECHA.minusDays(1), 100, 80, null, null, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_rechazar_lote_con_aforo_no_positivo() {
        assertThatThrownBy(() -> turnoService.crearLote(new CrearTurnosLoteRequest(
                FECHA, FECHA, 0, 80, null, null, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> turnoService.crearLote(new CrearTurnosLoteRequest(
                FECHA, FECHA, 100, -5, null, null, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_rechazar_lote_con_horarios_inconsistentes() {
        assertThatThrownBy(() -> turnoService.crearLote(new CrearTurnosLoteRequest(
                FECHA, FECHA, 100, 80,
                LocalTime.of(9, 0), null, null, null)))
                .isInstanceOf(HorarioTurnoInvalidoException.class);
        assertThatThrownBy(() -> turnoService.crearLote(new CrearTurnosLoteRequest(
                FECHA, FECHA, 100, 80,
                LocalTime.of(9, 0), LocalTime.of(8, 0), null, null)))
                .isInstanceOf(HorarioTurnoInvalidoException.class);
    }

    private Turno turnoExistente(int aforoMaximo, int plazasOcupadas, EstadoTurno estado) {
        Turno turno = new Turno(
                FECHA,
                FranjaTurno.MANANA,
                LocalTime.of(10, 0),
                LocalTime.of(14, 30),
                aforoMaximo);
        ReflectionTestUtils.setField(turno, "id", TURNO_ID);
        ReflectionTestUtils.setField(turno, "plazasOcupadas", plazasOcupadas);
        ReflectionTestUtils.setField(turno, "estado", estado);
        return turno;
    }
}
