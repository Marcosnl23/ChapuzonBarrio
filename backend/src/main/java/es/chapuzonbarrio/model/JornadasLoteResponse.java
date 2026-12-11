package es.chapuzonbarrio.model;

import java.util.List;

public record JornadasLoteResponse(
        List<JornadaResponse> creadas,
        int totalCreados,
        int totalOmitidas) {
}
