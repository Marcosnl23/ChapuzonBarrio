package es.chapuzonbarrio.reservas;

import java.time.Instant;

public record ValidacionQrResponse(
        Long reservaId,
        Long turnoId,
        int plazas,
        EstadoReserva estado,
        Instant validadaEn) {
}
