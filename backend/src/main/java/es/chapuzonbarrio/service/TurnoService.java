package es.chapuzonbarrio.service;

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
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TurnoService {

    private static final int DIAS_MAXIMOS_LOTE = 14;

    private final TurnoRepository turnoRepository;

    public TurnoService(TurnoRepository turnoRepository) {
        this.turnoRepository = turnoRepository;
    }

    @Transactional
    public TurnoResponse crear(CrearTurnoRequest request) {
        if (request.fecha() == null || request.franja() == null) {
            throw new IllegalArgumentException("La fecha y la franja son obligatorias");
        }
        validarAforo(request.aforoMaximo());
        Horario horario = resolverHorario(request.franja(), request.horaInicio(), request.horaFin());
        if (turnoRepository.existsByFechaAndFranja(request.fecha(), request.franja())) {
            throw new TurnoDuplicadoException(
                    "Ya existe un turno para la fecha " + request.fecha()
                            + " y la franja " + request.franja());
        }
        Turno turno = new Turno(
                request.fecha(),
                request.franja(),
                horario.inicio(),
                horario.fin(),
                request.aforoMaximo());
        return TurnoResponse.desde(turnoRepository.save(turno));
    }

    @Transactional
    public TurnosLoteResponse crearLote(CrearTurnosLoteRequest request) {
        validarLote(request);
        Horario manana = resolverHorario(
                FranjaTurno.MANANA, request.horaInicioManana(), request.horaFinManana());
        Horario tarde = resolverHorario(
                FranjaTurno.TARDE, request.horaInicioTarde(), request.horaFinTarde());

        List<TurnoResponse> creados = new ArrayList<>();
        int omitidos = 0;
        for (LocalDate fecha = request.fechaDesde();
                !fecha.isAfter(request.fechaHasta());
                fecha = fecha.plusDays(1)) {
            omitidos += crearSiFalta(
                    fecha, FranjaTurno.MANANA, manana, request.aforoManana(), creados);
            omitidos += crearSiFalta(
                    fecha, FranjaTurno.TARDE, tarde, request.aforoTarde(), creados);
        }
        return new TurnosLoteResponse(creados, creados.size(), omitidos);
    }

    @Transactional(readOnly = true)
    public TurnoResponse obtenerPorId(Long turnoId) {
        return TurnoResponse.desde(buscar(turnoId));
    }

    @Transactional(readOnly = true)
    public List<TurnoResponse> listarPorFecha(LocalDate fecha) {
        if (fecha == null) {
            throw new IllegalArgumentException("La fecha es obligatoria");
        }
        return turnoRepository.findByFechaOrderByFranjaAsc(fecha).stream()
                .map(TurnoResponse::desde)
                .toList();
    }

    @Transactional
    public TurnoResponse actualizarAforo(Long turnoId, int aforoMaximo) {
        validarAforo(aforoMaximo);
        Turno turno = buscar(turnoId);
        if (aforoMaximo < turno.getPlazasOcupadas()) {
            throw new ConflictoAforoTurnoException(
                    "El aforo máximo no puede ser inferior a las plazas ocupadas");
        }
        turno.actualizarAforo(aforoMaximo);
        return TurnoResponse.desde(turno);
    }

    @Transactional
    public TurnoResponse cambiarEstado(Long turnoId, EstadoTurno estado) {
        if (estado == null) {
            throw new IllegalArgumentException("El estado es obligatorio");
        }
        Turno turno = buscar(turnoId);
        turno.cambiarEstado(estado);
        return TurnoResponse.desde(turno);
    }

    @Transactional
    public TurnoResponse ocuparPlazas(Long turnoId, int cantidad) {
        validarCantidad(cantidad);
        Turno turno = buscar(turnoId);
        if (turno.getEstado() != EstadoTurno.ABIERTO) {
            throw new ConflictoAforoTurnoException("El turno está cerrado y no admite nuevas ocupaciones");
        }
        if (turno.getPlazasOcupadas() + cantidad > turno.getAforoMaximo()) {
            throw new ConflictoAforoTurnoException("No hay plazas libres suficientes en el turno");
        }
        turno.ocupar(cantidad);
        return TurnoResponse.desde(turno);
    }

    @Transactional
    public TurnoResponse liberarPlazas(Long turnoId, int cantidad) {
        validarCantidad(cantidad);
        Turno turno = buscar(turnoId);
        if (turno.getPlazasOcupadas() - cantidad < 0) {
            throw new ConflictoAforoTurnoException(
                    "No se pueden liberar más plazas de las ocupadas");
        }
        turno.liberar(cantidad);
        return TurnoResponse.desde(turno);
    }

    private int crearSiFalta(
            LocalDate fecha,
            FranjaTurno franja,
            Horario horario,
            int aforoMaximo,
            List<TurnoResponse> creados) {
        if (turnoRepository.existsByFechaAndFranja(fecha, franja)) {
            return 1;
        }
        Turno turno = new Turno(fecha, franja, horario.inicio(), horario.fin(), aforoMaximo);
        creados.add(TurnoResponse.desde(turnoRepository.save(turno)));
        return 0;
    }

    private void validarLote(CrearTurnosLoteRequest request) {
        if (request.fechaDesde() == null || request.fechaHasta() == null) {
            throw new IllegalArgumentException("Las fechas desde y hasta son obligatorias");
        }
        if (request.fechaHasta().isBefore(request.fechaDesde())) {
            throw new IllegalArgumentException(
                    "La fecha hasta no puede ser anterior a la fecha desde");
        }
        if (ChronoUnit.DAYS.between(request.fechaDesde(), request.fechaHasta())
                > DIAS_MAXIMOS_LOTE - 1) {
            throw new IllegalArgumentException(
                    "El rango de fechas no puede superar los " + DIAS_MAXIMOS_LOTE + " días");
        }
        validarAforo(request.aforoManana());
        validarAforo(request.aforoTarde());
    }

    private Turno buscar(Long turnoId) {
        return turnoRepository.findById(turnoId)
                .orElseThrow(() -> new TurnoNoEncontradoException(
                        "El turno " + turnoId + " no existe"));
    }

    private void validarAforo(Integer aforoMaximo) {
        if (aforoMaximo == null || aforoMaximo <= 0) {
            throw new IllegalArgumentException("El aforo máximo debe ser mayor que cero");
        }
    }

    private void validarCantidad(int cantidad) {
        if (cantidad <= 0) {
            throw new IllegalArgumentException("La cantidad de plazas debe ser mayor que cero");
        }
    }

    private Horario resolverHorario(FranjaTurno franja, LocalTime horaInicio, LocalTime horaFin) {
        if (horaInicio == null && horaFin == null) {
            return switch (franja) {
                case MANANA -> new Horario(LocalTime.of(10, 0), LocalTime.of(14, 30));
                case TARDE -> new Horario(LocalTime.of(15, 30), LocalTime.of(20, 30));
            };
        }
        if (horaInicio == null || horaFin == null) {
            throw new HorarioTurnoInvalidoException(
                    "Debe indicar horaInicio y horaFin, o ninguno de los dos");
        }
        if (!horaFin.isAfter(horaInicio)) {
            throw new HorarioTurnoInvalidoException(
                    "La hora de fin debe ser posterior a la hora de inicio");
        }
        return new Horario(horaInicio, horaFin);
    }

    private record Horario(LocalTime inicio, LocalTime fin) {
    }
}
