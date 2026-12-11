package es.chapuzonbarrio.model;

import jakarta.validation.constraints.NotNull;

public record ActualizarEstadoRequest(@NotNull EstadoJornada estado) {
}
