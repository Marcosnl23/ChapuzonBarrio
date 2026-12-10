package es.chapuzonbarrio.model;

import java.util.List;

public record AsistentesTurnoResponse(
        Long turnoId,
        int aforoMaximo,
        int plazasOcupadas,
        int plazasLibres,
        int plazasYaValidadas,
        int plazasPendientesLlegar,
        int plazasVentaTaquilla,
        List<AsistenteReservaItem> reservas) {
}
