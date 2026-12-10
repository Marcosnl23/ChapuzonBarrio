package es.chapuzonbarrio.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;
import java.time.LocalTime;

public record CrearTurnosLoteRequest(
        @NotNull LocalDate fechaDesde,
        @NotNull LocalDate fechaHasta,
        @NotNull @Positive Integer aforoManana,
        @NotNull @Positive Integer aforoTarde,
        LocalTime horaInicioManana,
        LocalTime horaFinManana,
        LocalTime horaInicioTarde,
        LocalTime horaFinTarde) {
}
