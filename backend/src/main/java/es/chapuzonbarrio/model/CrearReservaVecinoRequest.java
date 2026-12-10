package es.chapuzonbarrio.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record CrearReservaVecinoRequest(
        @NotNull @Positive Long turnoId,
        @Min(1) @Max(4) int plazas,
        Long bonoId,
        Boolean usarBonoAutomatico) {

    public CrearReservaVecinoRequest(Long turnoId, int plazas, Long bonoId) {
        this(turnoId, plazas, bonoId, false);
    }
}
