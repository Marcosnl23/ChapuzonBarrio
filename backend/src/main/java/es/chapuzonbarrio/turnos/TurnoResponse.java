package es.chapuzonbarrio.turnos;

import java.time.LocalDate;
import java.time.LocalTime;

public record TurnoResponse(
        Long id,
        LocalDate fecha,
        FranjaTurno franja,
        LocalTime horaInicio,
        LocalTime horaFin,
        int aforoMaximo,
        int plazasOcupadas,
        int plazasLibres,
        EstadoTurno estado) {

    public static TurnoResponse desde(Turno turno) {
        return new TurnoResponse(
                turno.getId(),
                turno.getFecha(),
                turno.getFranja(),
                turno.getHoraInicio(),
                turno.getHoraFin(),
                turno.getAforoMaximo(),
                turno.getPlazasOcupadas(),
                turno.getPlazasLibres(),
                turno.getEstado());
    }
}
