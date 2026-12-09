package es.chapuzonbarrio.reservas;

public record CancelacionReservaResponse(
        Long reservaId,
        EstadoReserva estado,
        boolean reembolsado) {
}
