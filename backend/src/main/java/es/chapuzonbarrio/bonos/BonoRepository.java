package es.chapuzonbarrio.bonos;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BonoRepository extends JpaRepository<Bono, Long> {

    List<Bono> findByUsuarioIdOrderByFechaCaducidadAscIdAsc(Long usuarioId);
}
