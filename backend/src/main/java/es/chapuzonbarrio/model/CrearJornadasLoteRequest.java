package es.chapuzonbarrio.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;
import java.time.LocalTime;

public record CrearJornadasLoteRequest(
        @NotNull LocalDate fechaDesde,
        @NotNull LocalDate fechaHasta,
        @NotNull @Positive Integer aforoMaximo,
        LocalTime horaInicio,
        LocalTime horaFin) {
}
