package es.chapuzonbarrio.model;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record EmitirBonoTaquillaRequest(
        @NotBlank @Email String emailVecino,
        @NotNull TipoBono tipo) {
}
