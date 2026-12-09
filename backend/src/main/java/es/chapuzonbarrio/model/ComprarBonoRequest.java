package es.chapuzonbarrio.model;

import jakarta.validation.constraints.NotNull;

public record ComprarBonoRequest(@NotNull TipoBono tipo) {
}
