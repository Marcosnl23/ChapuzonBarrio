package es.chapuzonbarrio.model;

import java.time.Instant;

public record AsistenteReservaItem(
        Long reservaId,
        OrigenReserva origen,
        ModalidadPago modalidadPago,
        int plazas,
        EstadoReserva estado,
        String emailVecino,
        String nombreVecino,
        Instant creadoEn,
        Instant validadaEn) {
}
