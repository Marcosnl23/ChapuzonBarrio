package es.chapuzonbarrio.turnos;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;
import java.time.LocalTime;

public record CrearTurnoRequest(
        @NotNull LocalDate fecha,
        @NotNull FranjaTurno franja,
        @NotNull @Positive Integer aforoMaximo,
        LocalTime horaInicio,
        LocalTime horaFin) {
}
