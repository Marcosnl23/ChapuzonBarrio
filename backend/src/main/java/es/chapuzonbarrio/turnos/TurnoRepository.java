package es.chapuzonbarrio.turnos;

import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TurnoRepository extends JpaRepository<Turno, Long> {

    List<Turno> findByFechaOrderByFranjaAsc(LocalDate fecha);

    boolean existsByFechaAndFranja(LocalDate fecha, FranjaTurno franja);
}
