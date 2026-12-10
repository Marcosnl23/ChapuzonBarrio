package es.chapuzonbarrio.model;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public record ReservaResponse(
        Long id,
        Long turnoId,
        Long usuarioId,
        Long bonoId,
        OrigenReserva origen,
        ModalidadPago modalidadPago,
        int plazas,
        EstadoReserva estado,
        String tokenQr,
        Instant creadoEn,
        LocalDate fecha,
        FranjaTurno franja,
        LocalTime horaInicio,
        LocalTime horaFin,
        String emailVecino) {

    public ReservaResponse(
            Long id,
            Long turnoId,
            Long usuarioId,
            Long bonoId,
            OrigenReserva origen,
            ModalidadPago modalidadPago,
            int plazas,
            EstadoReserva estado,
            String tokenQr,
            Instant creadoEn) {
        this(id, turnoId, usuarioId, bonoId, origen, modalidadPago, plazas, estado,
                tokenQr, creadoEn, null, null, null, null, null);
    }

    public static ReservaResponse desde(Reserva reserva) {
        Turno turno = reserva.getTurno();
        return new ReservaResponse(
                reserva.getId(),
                turno.getId(),
                reserva.getUsuario() == null ? null : reserva.getUsuario().getId(),
                reserva.getBono() == null ? null : reserva.getBono().getId(),
                reserva.getOrigen(),
                reserva.getModalidadPago(),
                reserva.getPlazas(),
                reserva.getEstado(),
                reserva.getTokenQr(),
                reserva.getCreadoEn(),
                turno.getFecha(),
                turno.getFranja(),
                turno.getHoraInicio(),
                turno.getHoraFin(),
                reserva.getUsuario() == null ? null : reserva.getUsuario().getEmail());
    }
}
