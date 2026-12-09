package es.chapuzonbarrio.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record ActualizarAforoRequest(@NotNull @Positive Integer aforoMaximo) {
}
