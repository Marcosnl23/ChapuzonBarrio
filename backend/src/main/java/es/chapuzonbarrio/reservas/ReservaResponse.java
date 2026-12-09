package es.chapuzonbarrio.reservas;

import java.time.Instant;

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
        Instant creadoEn) {

    public static ReservaResponse desde(Reserva reserva) {
        return new ReservaResponse(
                reserva.getId(),
                reserva.getTurno().getId(),
                reserva.getUsuario() == null ? null : reserva.getUsuario().getId(),
                reserva.getBono() == null ? null : reserva.getBono().getId(),
                reserva.getOrigen(),
                reserva.getModalidadPago(),
                reserva.getPlazas(),
                reserva.getEstado(),
                reserva.getTokenQr(),
                reserva.getCreadoEn());
    }
}
