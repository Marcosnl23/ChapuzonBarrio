package es.chapuzonbarrio.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record CrearVentaTaquillaRequest(
        @NotNull @Positive Long jornadaId,
        @Min(1) @Max(4) int plazas) {
}
