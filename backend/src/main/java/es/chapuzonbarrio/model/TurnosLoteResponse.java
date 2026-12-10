package es.chapuzonbarrio.model;

import java.util.List;

public record TurnosLoteResponse(
        List<TurnoResponse> creados,
        int totalCreados,
        int totalOmitidos) {
}
