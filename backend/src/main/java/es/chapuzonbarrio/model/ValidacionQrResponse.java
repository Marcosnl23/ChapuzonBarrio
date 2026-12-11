package es.chapuzonbarrio.model;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public record ValidacionQrResponse(
        Long reservaId,
        Long jornadaId,
        int plazas,
        EstadoReserva estado,
        Instant validadaEn,
        LocalDate fecha,
        LocalTime horaInicio,
        LocalTime horaFin,
        String emailVecino) {

    public ValidacionQrResponse(
            Long reservaId,
            Long jornadaId,
            int plazas,
            EstadoReserva estado,
            Instant validadaEn) {
        this(reservaId, jornadaId, plazas, estado, validadaEn, null, null, null, null);
    }

    public static ValidacionQrResponse desde(Reserva reserva) {
        Jornada jornada = reserva.getJornada();
        return new ValidacionQrResponse(
                reserva.getId(),
                jornada.getId(),
                reserva.getPlazas(),
                reserva.getEstado(),
                reserva.getValidadaEn(),
                jornada.getFecha(),
                jornada.getHoraInicio(),
                jornada.getHoraFin(),
                reserva.getUsuario() == null ? null : reserva.getUsuario().getEmail());
    }
}
