package es.chapuzonbarrio.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;
import java.time.LocalTime;

public record CrearJornadaRequest(
        @NotNull LocalDate fecha,
        @NotNull @Positive Integer aforoMaximo,
        LocalTime horaInicio,
        LocalTime horaFin) {
}
