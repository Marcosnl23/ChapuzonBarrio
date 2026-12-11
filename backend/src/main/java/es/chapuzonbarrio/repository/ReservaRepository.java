package es.chapuzonbarrio.repository;

import es.chapuzonbarrio.model.EstadoReserva;
import es.chapuzonbarrio.model.Reserva;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReservaRepository extends JpaRepository<Reserva, Long> {

    boolean existsByUsuarioIdAndJornadaIdAndEstado(
            Long usuarioId, Long jornadaId, EstadoReserva estado);

    List<Reserva> findByUsuarioIdOrderByCreadoEnDescIdDesc(Long usuarioId);

    @Query("select r from Reserva r join fetch r.jornada left join fetch r.bono "
            + "left join fetch r.usuario where r.usuario.id = :usuarioId "
            + "order by r.creadoEn desc, r.id desc")
    List<Reserva> findConDetalleByUsuarioId(@Param("usuarioId") Long usuarioId);

    @Query("select r from Reserva r join fetch r.jornada left join fetch r.usuario "
            + "where r.jornada.id = :jornadaId "
            + "and r.estado <> es.chapuzonbarrio.model.EstadoReserva.CANCELADA "
            + "order by case when r.estado = es.chapuzonbarrio.model.EstadoReserva.ACTIVA "
            + "then 0 else 1 end, r.creadoEn desc, r.id desc")
    List<Reserva> findAsistentesPorJornadaId(@Param("jornadaId") Long jornadaId);
}
