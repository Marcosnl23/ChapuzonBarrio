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
        String emailVecino,
        int importeCentimos) {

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
            Instant creadoEn,
            int importeCentimos) {
        this(id, jornadaId, usuarioId, bonoId, origen, modalidadPago, plazas, estado,
                tokenQr, creadoEn, null, null, null, null, importeCentimos);
    }

    public static ReservaResponse desde(Reserva reserva) {
        Jornada jornada = reserva.getJornada();
        return new ReservaResponse(
                reserva.getId(),
                jornada.getId(),
                reserva.getUsuario() != null ? reserva.getUsuario().getId() : null,
                reserva.getBono() != null ? reserva.getBono().getId() : null,
                reserva.getOrigen(),
                reserva.getModalidadPago(),
                reserva.getPlazas(),
                reserva.getEstado(),
                reserva.getTokenQr(),
                reserva.getCreadoEn(),
                jornada.getFecha(),
                jornada.getHoraInicio(),
                jornada.getHoraFin(),
                reserva.getUsuario() != null ? reserva.getUsuario().getEmail() : null,
                reserva.getImporteCentimos());
    }
}
