package es.chapuzonbarrio.model;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public record ReservaResponse(
        Long id,
        Long jornadaId,
        Long usuarioId,
        Long bonoId,
        OrigenReserva origen,
        ModalidadPago modalidadPago,
        int plazas,
        EstadoReserva estado,
        String tokenQr,
        Instant creadoEn,
        LocalDate fecha,
        LocalTime horaInicio,
        LocalTime horaFin,
        String emailVecino) {

    public ReservaResponse(
            Long id,
            Long jornadaId,
            Long usuarioId,
            Long bonoId,
            OrigenReserva origen,
            ModalidadPago modalidadPago,
            int plazas,
            EstadoReserva estado,
            String tokenQr,
            Instant creadoEn) {
        this(id, jornadaId, usuarioId, bonoId, origen, modalidadPago, plazas, estado,
                tokenQr, creadoEn, null, null, null, null);
    }

    public static ReservaResponse desde(Reserva reserva) {
        Jornada jornada = reserva.getJornada();
        return new ReservaResponse(
                reserva.getId(),
                jornada.getId(),
                reserva.getUsuario() == null ? null : reserva.getUsuario().getId(),
                reserva.getBono() == null ? null : reserva.getBono().getId(),
                reserva.getOrigen(),
                reserva.getModalidadPago(),
                reserva.getPlazas(),
                reserva.getEstado(),
                reserva.getTokenQr(),
                reserva.getCreadoEn(),
                jornada.getFecha(),
                jornada.getHoraInicio(),
                jornada.getHoraFin(),
                reserva.getUsuario() == null ? null : reserva.getUsuario().getEmail());
    }
}
