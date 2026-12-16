package es.chapuzonbarrio.model;

public record PreciosResponse(
        int entradaEntreSemanaCentimos,
        int entradaFinSemanaCentimos,
        int bonoDiezCentimos,
        int bonoVeinteCentimos) {
}
