package es.chapuzonbarrio.turnos;

import jakarta.validation.constraints.NotNull;

public record ActualizarEstadoRequest(@NotNull EstadoTurno estado) {
}
