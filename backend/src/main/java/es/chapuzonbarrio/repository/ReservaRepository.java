package es.chapuzonbarrio.repository;

import es.chapuzonbarrio.model.EstadoReserva;
import es.chapuzonbarrio.model.Reserva;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReservaRepository extends JpaRepository<Reserva, Long> {

    boolean existsByUsuarioIdAndTurnoIdAndEstado(Long usuarioId, Long turnoId, EstadoReserva estado);

    List<Reserva> findByUsuarioIdOrderByCreadoEnDescIdDesc(Long usuarioId);
}
