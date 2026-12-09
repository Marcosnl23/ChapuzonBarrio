package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.CrearTurnoRequest;
import es.chapuzonbarrio.model.EstadoTurno;
import es.chapuzonbarrio.model.Turno;
import es.chapuzonbarrio.model.TurnoResponse;
import es.chapuzonbarrio.repository.TurnoRepository;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TurnoService {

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
        Horario horario = resolverHorario(request);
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

    private Horario resolverHorario(CrearTurnoRequest request) {
        if (request.horaInicio() == null && request.horaFin() == null) {
            return switch (request.franja()) {
                case MANANA -> new Horario(LocalTime.of(10, 0), LocalTime.of(14, 30));
                case TARDE -> new Horario(LocalTime.of(15, 30), LocalTime.of(20, 30));
            };
        }
        if (request.horaInicio() == null || request.horaFin() == null) {
            throw new HorarioTurnoInvalidoException(
                    "Debe indicar horaInicio y horaFin, o ninguno de los dos");
        }
        if (!request.horaFin().isAfter(request.horaInicio())) {
            throw new HorarioTurnoInvalidoException(
                    "La hora de fin debe ser posterior a la hora de inicio");
        }
        return new Horario(request.horaInicio(), request.horaFin());
    }

    private record Horario(LocalTime inicio, LocalTime fin) {
    }
}
