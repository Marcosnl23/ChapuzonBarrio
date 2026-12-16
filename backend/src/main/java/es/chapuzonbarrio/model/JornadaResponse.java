package es.chapuzonbarrio.model;

import java.time.LocalDate;
import java.time.LocalTime;

public record JornadaResponse(
        Long id,
        LocalDate fecha,
        LocalTime horaInicio,
        LocalTime horaFin,
        int aforoMaximo,
        int plazasOcupadas,
        int plazasLibres,
        EstadoJornada estado,
        int precioEntradaCentimos) {

    public static JornadaResponse desde(Jornada jornada, int precioEntradaCentimos) {
        return new JornadaResponse(
                jornada.getId(),
                jornada.getFecha(),
                jornada.getHoraInicio(),
                jornada.getHoraFin(),
                jornada.getAforoMaximo(),
                jornada.getPlazasOcupadas(),
                jornada.getPlazasLibres(),
                jornada.getEstado(),
                precioEntradaCentimos);
    }
}
