package es.chapuzonbarrio.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import es.chapuzonbarrio.model.CrearJornadaRequest;
import es.chapuzonbarrio.model.CrearJornadasLoteRequest;
import es.chapuzonbarrio.model.EstadoJornada;
import es.chapuzonbarrio.model.Jornada;
import es.chapuzonbarrio.model.JornadaResponse;
import es.chapuzonbarrio.model.JornadasLoteResponse;
import es.chapuzonbarrio.repository.JornadaRepository;
import es.chapuzonbarrio.service.PrecioService;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class JornadaServiceTest {

    @org.junit.jupiter.api.BeforeEach
    void stubPrecio() {
        org.mockito.Mockito.lenient().when(precioService.precioEntradaCentimos(any(LocalDate.class))).thenReturn(300);
    }

    private static final LocalDate FECHA = LocalDate.of(2026, 7, 15);
    private static final Long JORNADA_ID = 1L;
    private static final LocalTime APERTURA_POR_DEFECTO = LocalTime.of(10, 0);
    private static final LocalTime CIERRE_POR_DEFECTO = LocalTime.of(20, 30);

    @Mock
    private JornadaRepository jornadaRepository;

    @Mock
    private PrecioService precioService;

    @InjectMocks
    private JornadaService jornadaService;

    @Test
    void deberia_crear_jornada_con_horario_por_defecto() {
        when(jornadaRepository.existsByFecha(FECHA)).thenReturn(false);
        when(jornadaRepository.save(any(Jornada.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        JornadaResponse respuesta = jornadaService.crear(
                new CrearJornadaRequest(FECHA, 100, null, null));

        assertThat(respuesta.horaInicio()).isEqualTo(APERTURA_POR_DEFECTO);
        assertThat(respuesta.horaFin()).isEqualTo(CIERRE_POR_DEFECTO);
        assertThat(respuesta.plazasOcupadas()).isZero();
        assertThat(respuesta.plazasLibres()).isEqualTo(100);
        assertThat(respuesta.estado()).isEqualTo(EstadoJornada.ABIERTO);
    }

    @Test
    void deberia_crear_jornada_con_horario_personalizado() {
        when(jornadaRepository.existsByFecha(FECHA)).thenReturn(false);
        when(jornadaRepository.save(any(Jornada.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        JornadaResponse respuesta = jornadaService.crear(new CrearJornadaRequest(
                FECHA, 100, LocalTime.of(9, 30), LocalTime.of(21, 0)));

        assertThat(respuesta.horaInicio()).isEqualTo(LocalTime.of(9, 30));
        assertThat(respuesta.horaFin()).isEqualTo(LocalTime.of(21, 0));
    }

    @Test
    void deberia_rechazar_creacion_con_solo_hora_inicio() {
        CrearJornadaRequest peticion = new CrearJornadaRequest(
                FECHA, 100, LocalTime.of(9, 30), null);

        assertThatThrownBy(() -> jornadaService.crear(peticion))
                .isInstanceOf(HorarioJornadaInvalidoException.class);
    }

    @Test
    void deberia_rechazar_creacion_con_solo_hora_fin() {
        CrearJornadaRequest peticion = new CrearJornadaRequest(
                FECHA, 100, null, LocalTime.of(20, 30));

        assertThatThrownBy(() -> jornadaService.crear(peticion))
                .isInstanceOf(HorarioJornadaInvalidoException.class);
    }

    @Test
    void deberia_rechazar_creacion_con_hora_fin_menor_o_igual_a_inicio() {
        CrearJornadaRequest finAnterior = new CrearJornadaRequest(
                FECHA, 100, LocalTime.of(20, 0), LocalTime.of(10, 0));
        CrearJornadaRequest finIgual = new CrearJornadaRequest(
                FECHA, 100, LocalTime.of(20, 0), LocalTime.of(20, 0));

        assertThatThrownBy(() -> jornadaService.crear(finAnterior))
                .isInstanceOf(HorarioJornadaInvalidoException.class);
        assertThatThrownBy(() -> jornadaService.crear(finIgual))
                .isInstanceOf(HorarioJornadaInvalidoException.class);
    }

    @Test
    void deberia_rechazar_creacion_sin_fecha_o_con_aforo_no_positivo() {
        assertThatThrownBy(() -> jornadaService.crear(
                new CrearJornadaRequest(null, 100, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> jornadaService.crear(
                new CrearJornadaRequest(FECHA, 0, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
        verify(jornadaRepository, never()).save(any(Jornada.class));
    }

    @Test
    void deberia_rechazar_jornada_duplicada_para_la_misma_fecha() {
        when(jornadaRepository.existsByFecha(FECHA)).thenReturn(true);

        assertThatThrownBy(() -> jornadaService.crear(
                new CrearJornadaRequest(FECHA, 100, null, null)))
                .isInstanceOf(JornadaDuplicadaException.class);
    }

    @Test
    void deberia_actualizar_aforo_cuando_no_baja_de_plazas_ocupadas() {
        Jornada jornada = jornadaExistente(100, 40, EstadoJornada.ABIERTO);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        JornadaResponse respuesta = jornadaService.actualizarAforo(JORNADA_ID, 120);

        assertThat(respuesta.aforoMaximo()).isEqualTo(120);
        assertThat(respuesta.plazasLibres()).isEqualTo(80);
    }

    @Test
    void deberia_rechazar_aforo_inferior_a_plazas_ocupadas_sin_modificarlo() {
        Jornada jornada = jornadaExistente(100, 40, EstadoJornada.ABIERTO);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        assertThatThrownBy(() -> jornadaService.actualizarAforo(JORNADA_ID, 35))
                .isInstanceOf(ConflictoAforoJornadaException.class);
        assertThat(jornada.getAforoMaximo()).isEqualTo(100);
    }

    @Test
    void deberia_cambiar_estado_de_la_jornada() {
        Jornada jornada = jornadaExistente(100, 40, EstadoJornada.ABIERTO);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        JornadaResponse respuesta = jornadaService.cambiarEstado(
                JORNADA_ID, EstadoJornada.CERRADO);

        assertThat(respuesta.estado()).isEqualTo(EstadoJornada.CERRADO);
    }

    @Test
    void deberia_rechazar_cambio_de_estado_nulo() {
        assertThatThrownBy(() -> jornadaService.cambiarEstado(JORNADA_ID, null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_ocupar_plazas_en_jornada_abierta() {
        Jornada jornada = jornadaExistente(10, 9, EstadoJornada.ABIERTO);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        JornadaResponse respuesta = jornadaService.ocuparPlazas(JORNADA_ID, 1);

        assertThat(respuesta.plazasOcupadas()).isEqualTo(10);
        assertThat(respuesta.plazasLibres()).isZero();
    }

    @Test
    void deberia_rechazar_ocupacion_en_jornada_cerrada() {
        Jornada jornada = jornadaExistente(10, 5, EstadoJornada.CERRADO);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        assertThatThrownBy(() -> jornadaService.ocuparPlazas(JORNADA_ID, 1))
                .isInstanceOf(ConflictoAforoJornadaException.class);
        assertThat(jornada.getPlazasOcupadas()).isEqualTo(5);
    }

    @Test
    void deberia_rechazar_ocupacion_sin_plazas_suficientes() {
        Jornada jornada = jornadaExistente(10, 10, EstadoJornada.ABIERTO);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        assertThatThrownBy(() -> jornadaService.ocuparPlazas(JORNADA_ID, 1))
                .isInstanceOf(ConflictoAforoJornadaException.class);
        assertThat(jornada.getPlazasOcupadas()).isEqualTo(10);
    }

    @Test
    void deberia_rechazar_ocupacion_de_jornada_inexistente() {
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> jornadaService.ocuparPlazas(JORNADA_ID, 1))
                .isInstanceOf(JornadaNoEncontradaException.class);
    }

    @Test
    void deberia_rechazar_ocupacion_con_cantidad_no_positiva() {
        assertThatThrownBy(() -> jornadaService.ocuparPlazas(JORNADA_ID, 0))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_liberar_plazas_en_jornada_cerrada() {
        Jornada jornada = jornadaExistente(10, 5, EstadoJornada.CERRADO);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        JornadaResponse respuesta = jornadaService.liberarPlazas(JORNADA_ID, 2);

        assertThat(respuesta.plazasOcupadas()).isEqualTo(3);
    }

    @Test
    void deberia_rechazar_liberacion_que_deje_plazas_negativas() {
        Jornada jornada = jornadaExistente(10, 1, EstadoJornada.ABIERTO);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        assertThatThrownBy(() -> jornadaService.liberarPlazas(JORNADA_ID, 2))
                .isInstanceOf(ConflictoAforoJornadaException.class);
        assertThat(jornada.getPlazasOcupadas()).isEqualTo(1);
    }

    @Test
    void deberia_rechazar_liberacion_de_jornada_inexistente() {
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> jornadaService.liberarPlazas(JORNADA_ID, 1))
                .isInstanceOf(JornadaNoEncontradaException.class);
    }

    @Test
    void deberia_rechazar_liberacion_con_cantidad_no_positiva() {
        assertThatThrownBy(() -> jornadaService.liberarPlazas(JORNADA_ID, -1))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_obtener_una_jornada_por_id() {
        Jornada jornada = jornadaExistente(100, 40, EstadoJornada.ABIERTO);
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.of(jornada));

        JornadaResponse respuesta = jornadaService.obtenerPorId(JORNADA_ID);

        assertThat(respuesta.id()).isEqualTo(JORNADA_ID);
        assertThat(respuesta.fecha()).isEqualTo(FECHA);
        assertThat(respuesta.plazasLibres()).isEqualTo(60);
    }

    @Test
    void deberia_rechazar_obtener_una_jornada_inexistente() {
        when(jornadaRepository.findById(JORNADA_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> jornadaService.obtenerPorId(JORNADA_ID))
                .isInstanceOf(JornadaNoEncontradaException.class);
    }

    @Test
    void deberia_listar_cero_o_una_jornada_por_fecha() {
        when(jornadaRepository.findByFecha(FECHA))
                .thenReturn(Optional.of(jornadaExistente(100, 40, EstadoJornada.ABIERTO)));

        List<JornadaResponse> conJornada = jornadaService.listarPorFecha(FECHA);
        assertThat(conJornada).hasSize(1);
        assertThat(conJornada.get(0).fecha()).isEqualTo(FECHA);

        when(jornadaRepository.findByFecha(FECHA.plusDays(1))).thenReturn(Optional.empty());
        assertThat(jornadaService.listarPorFecha(FECHA.plusDays(1))).isEmpty();
    }

    @Test
    void deberia_rechazar_listado_por_fecha_nula() {
        assertThatThrownBy(() -> jornadaService.listarPorFecha(null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_listar_jornadas_por_rango_de_hasta_treinta_y_un_dias() {
        LocalDate desde = FECHA;
        LocalDate hasta = FECHA.plusDays(30);
        when(jornadaRepository.findByFechaBetweenOrderByFechaAsc(desde, hasta))
                .thenReturn(List.of(
                        jornadaExistente(100, 0, EstadoJornada.ABIERTO),
                        jornadaExistente(100, 0, EstadoJornada.ABIERTO)));

        List<JornadaResponse> respuesta = jornadaService.listarPorRango(desde, hasta);

        assertThat(respuesta).hasSize(2);
    }

    @Test
    void deberia_rechazar_rango_de_mas_de_treinta_y_un_dias() {
        assertThatThrownBy(() -> jornadaService.listarPorRango(FECHA, FECHA.plusDays(31)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_rechazar_rango_con_fecha_hasta_anterior_a_la_fecha_desde() {
        assertThatThrownBy(() -> jornadaService.listarPorRango(FECHA, FECHA.minusDays(1)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_rechazar_rango_con_fechas_nulas() {
        assertThatThrownBy(() -> jornadaService.listarPorRango(null, FECHA))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> jornadaService.listarPorRango(FECHA, null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_crear_lote_de_jornadas_omitiendo_las_ya_existentes() {
        LocalDate desde = FECHA;
        LocalDate hasta = FECHA.plusDays(2);
        when(jornadaRepository.existsByFecha(any(LocalDate.class))).thenReturn(false);
        when(jornadaRepository.existsByFecha(desde.plusDays(1))).thenReturn(true);
        when(jornadaRepository.save(any(Jornada.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        JornadasLoteResponse respuesta = jornadaService.crearLote(
                new CrearJornadasLoteRequest(desde, hasta, 100, null, null));

        assertThat(respuesta.totalCreados()).isEqualTo(2);
        assertThat(respuesta.totalOmitidas()).isEqualTo(1);
        assertThat(respuesta.creadas()).hasSize(2);
        assertThat(respuesta.creadas().get(0).horaInicio()).isEqualTo(APERTURA_POR_DEFECTO);
        assertThat(respuesta.creadas().get(0).horaFin()).isEqualTo(CIERRE_POR_DEFECTO);
    }

    @Test
    void deberia_crear_lote_con_horario_personalizado() {
        when(jornadaRepository.existsByFecha(any(LocalDate.class))).thenReturn(false);
        when(jornadaRepository.save(any(Jornada.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        JornadasLoteResponse respuesta = jornadaService.crearLote(new CrearJornadasLoteRequest(
                FECHA, FECHA, 100, LocalTime.of(9, 0), LocalTime.of(19, 0)));

        assertThat(respuesta.totalCreados()).isEqualTo(1);
        assertThat(respuesta.creadas().get(0).horaInicio()).isEqualTo(LocalTime.of(9, 0));
        assertThat(respuesta.creadas().get(0).horaFin()).isEqualTo(LocalTime.of(19, 0));
    }

    @Test
    void deberia_crear_lote_de_treinta_y_un_dias_inclusive() {
        when(jornadaRepository.existsByFecha(any(LocalDate.class))).thenReturn(false);
        when(jornadaRepository.save(any(Jornada.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        JornadasLoteResponse respuesta = jornadaService.crearLote(
                new CrearJornadasLoteRequest(FECHA, FECHA.plusDays(30), 100, null, null));

        assertThat(respuesta.totalCreados()).isEqualTo(31);
        assertThat(respuesta.totalOmitidas()).isZero();
    }

    @Test
    void deberia_rechazar_lote_con_rango_mayor_de_treinta_y_un_dias() {
        assertThatThrownBy(() -> jornadaService.crearLote(
                new CrearJornadasLoteRequest(FECHA, FECHA.plusDays(31), 100, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_rechazar_lote_con_fecha_hasta_anterior_a_la_fecha_desde() {
        assertThatThrownBy(() -> jornadaService.crearLote(
                new CrearJornadasLoteRequest(FECHA, FECHA.minusDays(1), 100, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_rechazar_lote_con_fechas_nulas() {
        assertThatThrownBy(() -> jornadaService.crearLote(
                new CrearJornadasLoteRequest(null, FECHA, 100, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> jornadaService.crearLote(
                new CrearJornadasLoteRequest(FECHA, null, 100, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deberia_rechazar_lote_con_aforo_no_positivo() {
        assertThatThrownBy(() -> jornadaService.crearLote(
                new CrearJornadasLoteRequest(FECHA, FECHA, 0, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
        verify(jornadaRepository, never()).save(any(Jornada.class));
    }

    @Test
    void deberia_rechazar_lote_con_horarios_inconsistentes() {
        assertThatThrownBy(() -> jornadaService.crearLote(new CrearJornadasLoteRequest(
                FECHA, FECHA, 100, LocalTime.of(9, 0), null)))
                .isInstanceOf(HorarioJornadaInvalidoException.class);
        assertThatThrownBy(() -> jornadaService.crearLote(new CrearJornadasLoteRequest(
                FECHA, FECHA, 100, LocalTime.of(19, 0), LocalTime.of(9, 0))))
                .isInstanceOf(HorarioJornadaInvalidoException.class);
    }

    private Jornada jornadaExistente(int aforoMaximo, int plazasOcupadas, EstadoJornada estado) {
        Jornada jornada = new Jornada(
                FECHA, APERTURA_POR_DEFECTO, CIERRE_POR_DEFECTO, aforoMaximo);
        ReflectionTestUtils.setField(jornada, "id", JORNADA_ID);
        ReflectionTestUtils.setField(jornada, "plazasOcupadas", plazasOcupadas);
        ReflectionTestUtils.setField(jornada, "estado", estado);
        return jornada;
    }
}

