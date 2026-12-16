package es.chapuzonbarrio.service;

import es.chapuzonbarrio.model.CrearJornadaRequest;
import es.chapuzonbarrio.model.CrearJornadasLoteRequest;
import es.chapuzonbarrio.model.EstadoJornada;
import es.chapuzonbarrio.model.Jornada;
import es.chapuzonbarrio.model.JornadaResponse;
import es.chapuzonbarrio.model.JornadasLoteResponse;
import es.chapuzonbarrio.repository.JornadaRepository;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class JornadaService {

    private static final int DIAS_MAXIMOS_LOTE = 31;
    private static final LocalTime APERTURA_POR_DEFECTO = LocalTime.of(10, 0);
    private static final LocalTime CIERRE_POR_DEFECTO = LocalTime.of(20, 30);

    private final JornadaRepository jornadaRepository;
    private final PrecioService precioService;

    public JornadaService(JornadaRepository jornadaRepository, PrecioService precioService) {
        this.jornadaRepository = jornadaRepository;
        this.precioService = precioService;
    }

    @Transactional
    public JornadaResponse crear(CrearJornadaRequest request) {
        if (request.fecha() == null) {
            throw new IllegalArgumentException("La fecha es obligatoria");
        }
        validarAforo(request.aforoMaximo());
        Horario horario = resolverHorario(request.horaInicio(), request.horaFin());
        if (jornadaRepository.existsByFecha(request.fecha())) {
            throw new JornadaDuplicadaException(
                    "Ya existe una jornada para la fecha " + request.fecha());
        }
        Jornada jornada = new Jornada(
                request.fecha(), horario.inicio(), horario.fin(), request.aforoMaximo());
        Jornada guardada = jornadaRepository.save(jornada);
        return JornadaResponse.desde(guardada, precioService.precioEntradaCentimos(guardada.getFecha()));
    }

    @Transactional
    public JornadasLoteResponse crearLote(CrearJornadasLoteRequest request) {
        validarLote(request);
        Horario horario = resolverHorario(request.horaInicio(), request.horaFin());

        List<JornadaResponse> creadas = new ArrayList<>();
        int omitidas = 0;
        for (LocalDate fecha = request.fechaDesde();
                !fecha.isAfter(request.fechaHasta());
                fecha = fecha.plusDays(1)) {
            if (jornadaRepository.existsByFecha(fecha)) {
                omitidas++;
                continue;
            }
            Jornada jornada = new Jornada(
                    fecha, horario.inicio(), horario.fin(), request.aforoMaximo());
            Jornada guardadaLote = jornadaRepository.save(jornada);
            creadas.add(JornadaResponse.desde(guardadaLote, precioService.precioEntradaCentimos(guardadaLote.getFecha())));
        }
        return new JornadasLoteResponse(creadas, creadas.size(), omitidas);
    }

    @Transactional(readOnly = true)
    public JornadaResponse obtenerPorId(Long jornadaId) {
        Jornada jornada = buscar(jornadaId);
        return JornadaResponse.desde(jornada, precioService.precioEntradaCentimos(jornada.getFecha()));
    }

    @Transactional(readOnly = true)
    public List<JornadaResponse> listarPorFecha(LocalDate fecha) {
        if (fecha == null) {
            throw new IllegalArgumentException("La fecha es obligatoria");
        }
        return jornadaRepository.findByFecha(fecha).stream()
                .map(j -> JornadaResponse.desde(j, precioService.precioEntradaCentimos(j.getFecha())))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<JornadaResponse> listarPorRango(LocalDate fechaDesde, LocalDate fechaHasta) {
        validarRango(fechaDesde, fechaHasta);
        return jornadaRepository.findByFechaBetweenOrderByFechaAsc(fechaDesde, fechaHasta)
                .stream()
                .map(j -> JornadaResponse.desde(j, precioService.precioEntradaCentimos(j.getFecha())))
                .toList();
    }

    @Transactional
    public JornadaResponse actualizarAforo(Long jornadaId, int aforoMaximo) {
        validarAforo(aforoMaximo);
        Jornada jornada = buscar(jornadaId);
        if (aforoMaximo < jornada.getPlazasOcupadas()) {
            throw new ConflictoAforoJornadaException(
                    "El aforo máximo no puede ser inferior a las plazas ocupadas");
        }
        jornada.actualizarAforo(aforoMaximo);
        return JornadaResponse.desde(jornada, precioService.precioEntradaCentimos(jornada.getFecha()));
    }

    @Transactional
    public JornadaResponse cambiarEstado(Long jornadaId, EstadoJornada estado) {
        if (estado == null) {
            throw new IllegalArgumentException("El estado es obligatorio");
        }
        Jornada jornada = buscar(jornadaId);
        jornada.cambiarEstado(estado);
        return JornadaResponse.desde(jornada, precioService.precioEntradaCentimos(jornada.getFecha()));
    }

    @Transactional
    public JornadaResponse ocuparPlazas(Long jornadaId, int cantidad) {
        validarCantidad(cantidad);
        Jornada jornada = buscar(jornadaId);
        if (jornada.getEstado() != EstadoJornada.ABIERTO) {
            throw new ConflictoAforoJornadaException(
                    "La jornada está cerrada y no admite nuevas ocupaciones");
        }
        if (jornada.getPlazasOcupadas() + cantidad > jornada.getAforoMaximo()) {
            throw new ConflictoAforoJornadaException("No hay plazas libres suficientes en la jornada");
        }
        jornada.ocupar(cantidad);
        return JornadaResponse.desde(jornada, precioService.precioEntradaCentimos(jornada.getFecha()));
    }

    @Transactional
    public JornadaResponse liberarPlazas(Long jornadaId, int cantidad) {
        validarCantidad(cantidad);
        Jornada jornada = buscar(jornadaId);
        if (jornada.getPlazasOcupadas() - cantidad < 0) {
            throw new ConflictoAforoJornadaException(
                    "No se pueden liberar más plazas de las ocupadas");
        }
        jornada.liberar(cantidad);
        return JornadaResponse.desde(jornada, precioService.precioEntradaCentimos(jornada.getFecha()));
    }

    private void validarLote(CrearJornadasLoteRequest request) {
        if (request.fechaDesde() == null || request.fechaHasta() == null) {
            throw new IllegalArgumentException("Las fechas desde y hasta son obligatorias");
        }
        validarRango(request.fechaDesde(), request.fechaHasta());
        validarAforo(request.aforoMaximo());
    }

    private void validarRango(LocalDate fechaDesde, LocalDate fechaHasta) {
        if (fechaDesde == null || fechaHasta == null) {
            throw new IllegalArgumentException("Las fechas desde y hasta son obligatorias");
        }
        if (fechaHasta.isBefore(fechaDesde)) {
            throw new IllegalArgumentException(
                    "La fecha hasta no puede ser anterior a la fecha desde");
        }
        if (ChronoUnit.DAYS.between(fechaDesde, fechaHasta) > DIAS_MAXIMOS_LOTE - 1) {
            throw new IllegalArgumentException(
                    "El rango de fechas no puede superar los " + DIAS_MAXIMOS_LOTE + " días");
        }
    }

    private Jornada buscar(Long jornadaId) {
        return jornadaRepository.findById(jornadaId)
                .orElseThrow(() -> new JornadaNoEncontradaException(
                        "La jornada " + jornadaId + " no existe"));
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

    private Horario resolverHorario(LocalTime horaInicio, LocalTime horaFin) {
        if (horaInicio == null && horaFin == null) {
            return new Horario(APERTURA_POR_DEFECTO, CIERRE_POR_DEFECTO);
        }
        if (horaInicio == null || horaFin == null) {
            throw new HorarioJornadaInvalidoException(
                    "Debe indicar horaInicio y horaFin, o ninguno de los dos");
        }
        if (!horaFin.isAfter(horaInicio)) {
            throw new HorarioJornadaInvalidoException(
                    "La hora de fin debe ser posterior a la hora de inicio");
        }
        return new Horario(horaInicio, horaFin);
    }

    private record Horario(LocalTime inicio, LocalTime fin) {
    }
}
