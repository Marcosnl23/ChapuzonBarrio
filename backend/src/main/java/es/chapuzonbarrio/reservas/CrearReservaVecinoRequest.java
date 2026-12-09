package es.chapuzonbarrio.reservas;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record CrearReservaVecinoRequest(
        @NotNull @Positive Long turnoId,
        @Min(1) @Max(4) int plazas,
        Long bonoId) {
}
