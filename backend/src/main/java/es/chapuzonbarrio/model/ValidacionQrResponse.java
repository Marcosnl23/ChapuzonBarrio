package es.chapuzonbarrio.model;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public record ValidacionQrResponse(
        Long reservaId,
        Long turnoId,
        int plazas,
        EstadoReserva estado,
        Instant validadaEn,
        LocalDate fecha,
        FranjaTurno franja,
        LocalTime horaInicio,
        LocalTime horaFin,
        String emailVecino) {

    public ValidacionQrResponse(
            Long reservaId,
            Long turnoId,
            int plazas,
            EstadoReserva estado,
            Instant validadaEn) {
        this(reservaId, turnoId, plazas, estado, validadaEn, null, null, null, null, null);
    }

    public static ValidacionQrResponse desde(Reserva reserva) {
        Turno turno = reserva.getTurno();
        return new ValidacionQrResponse(
                reserva.getId(),
                turno.getId(),
                reserva.getPlazas(),
                reserva.getEstado(),
                reserva.getValidadaEn(),
                turno.getFecha(),
                turno.getFranja(),
                turno.getHoraInicio(),
                turno.getHoraFin(),
                reserva.getUsuario() == null ? null : reserva.getUsuario().getEmail());
    }
}
