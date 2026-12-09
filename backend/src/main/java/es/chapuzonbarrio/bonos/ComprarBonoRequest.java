package es.chapuzonbarrio.bonos;

import jakarta.validation.constraints.NotNull;

public record ComprarBonoRequest(@NotNull TipoBono tipo) {
}
