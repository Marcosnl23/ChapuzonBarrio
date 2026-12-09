package es.chapuzonbarrio.model;

public record CancelacionReservaResponse(
        Long reservaId,
        EstadoReserva estado,
        boolean reembolsado) {
}
