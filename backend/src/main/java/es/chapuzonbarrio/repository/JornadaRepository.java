package es.chapuzonbarrio.repository;

import es.chapuzonbarrio.model.Jornada;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JornadaRepository extends JpaRepository<Jornada, Long> {

    Optional<Jornada> findByFecha(LocalDate fecha);

    boolean existsByFecha(LocalDate fecha);

    List<Jornada> findByFechaBetweenOrderByFechaAsc(LocalDate fechaDesde, LocalDate fechaHasta);
}
